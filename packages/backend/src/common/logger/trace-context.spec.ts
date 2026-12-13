import { runWithRequestContext } from '../context/request-context';
import { logCore } from './log-core';
import {
  createTraceFrame,
  getErrorTrace,
  getTraceSummary,
  logFailure,
  logStep,
  logTraceEnd,
  logTraceError,
  logTraceStart,
  runWithTraceFrame,
  summarizeArgs,
  summarizeTrace,
  summarizeValue,
  wasErrorLoggedByTrace,
} from './trace-context';

function captureOutput() {
  const stdout = jest
    .spyOn(process.stdout, 'write')
    .mockImplementation(() => true as never);
  const stderr = jest
    .spyOn(process.stderr, 'write')
    .mockImplementation(() => true as never);
  return { stdout, stderr };
}

function records(spy: jest.SpyInstance): Array<Record<string, any>> {
  return spy.mock.calls.map((call) => JSON.parse(String(call[0])));
}

describe('trace-context', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.LOG_LEVEL = 'debug';
    process.env.LOG_FORMAT = 'json';
    process.env.ENVIRONMENT = 'test';
    logCore.refresh();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    logCore.refresh();
    jest.restoreAllMocks();
  });

  it('inherits the request correlation id and nests frames', () => {
    runWithRequestContext(
      {
        requestId: 'req-1',
        correlationId: 'corr-1',
        method: 'POST',
        path: '/api/v1/bookings',
        depth: 0,
      },
      () => {
        const outer = createTraceFrame({
          className: 'BookingService',
          methodName: 'create',
        });
        expect(outer.traceId).toBe('corr-1');
        expect(outer.depth).toBe(0);

        const inner = runWithTraceFrame(outer, () =>
          createTraceFrame({
            className: 'PaymentService',
            methodName: 'charge',
          }),
        );
        expect(inner.traceId).toBe('corr-1');
        expect(inner.depth).toBe(1);
        expect(inner.parent?.method).toBe('BookingService.create');
      },
    );
  });

  it('records numbered checkpoints with durations', () => {
    const { stdout } = captureOutput();
    const frame = createTraceFrame({
      className: 'BookingService',
      methodName: 'create',
    });

    runWithTraceFrame(frame, () => {
      logStep('load_customer', { userId: 'u-1' });
      logStep('create_booking', { serviceRequestId: 'sr-1' });
    });

    expect(frame.steps).toHaveLength(2);
    expect(frame.steps[0].index).toBe(1);
    expect(frame.steps[1].index).toBe(2);
    expect(frame.steps[1].durationMs).toBeGreaterThanOrEqual(0);

    const summary = summarizeTrace(frame);
    expect(summary.lastStep).toBe('create_booking');
    expect(summary.stepIndex).toBe(2);
    expect(summary.stepCount).toBe(2);
    expect(summary.steps).toEqual(['load_customer', 'create_booking']);

    const steps = records(stdout).filter((r) => r.event === 'trace.step');
    expect(steps).toHaveLength(2);
    expect(steps[0]).toMatchObject({
      step: 'load_customer',
      stepIndex: 1,
      serviceMethod: 'BookingService.create',
      userId: 'u-1',
    });
  });

  it('exposes the active summary only inside a frame', () => {
    expect(getTraceSummary()).toBeUndefined();
    const frame = createTraceFrame({
      className: 'BookingService',
      methodName: 'create',
    });
    runWithTraceFrame(frame, () => {
      logStep('first');
      expect(getTraceSummary()?.method).toBe('BookingService.create');
    });
    expect(getTraceSummary()).toBeUndefined();
  });

  it('logs start and end records with method, duration and steps', () => {
    const { stdout } = captureOutput();
    const frame = createTraceFrame({
      className: 'BookingService',
      methodName: 'create',
      description: 'Creating a booking',
    });

    runWithTraceFrame(frame, () => {
      logStep('validate');
      logTraceStart(frame, { userId: 'u-1' });
      logTraceEnd(frame, 12.345, { id: 'sr-1' });
    });

    const output = records(stdout);
    const start = output.find((r) => r.event === 'trace.start');
    const end = output.find((r) => r.event === 'trace.end');

    expect(start).toMatchObject({
      serviceMethod: 'BookingService.create',
      description: 'Creating a booking',
      metadata: { args: { userId: 'u-1' } },
    });
    expect(end).toMatchObject({
      durationMs: 12.35,
      stepCount: 1,
      steps: ['validate'],
      lastStep: 'validate',
      lastStepIndex: 1,
      metadata: {
        result: { type: 'object', keys: ['id'], fields: { id: 'sr-1' } },
      },
    });
  });

  it('logs 4xx errors once as a warning without a stack', () => {
    const { stdout, stderr } = captureOutput();
    const frame = createTraceFrame({
      className: 'BookingService',
      methodName: 'create',
    });
    const error = Object.assign(new Error('Invalid input'), { status: 400 });

    runWithTraceFrame(frame, () => {
      logStep('validate');
      logTraceError(frame, error, 5);
    });

    const warn = records(stdout).find((r) => r.event === 'trace.error');
    expect(warn).toMatchObject({
      level: 'warn',
      step: 'validate',
      stepIndex: 1,
      status: 400,
    });
    expect(warn?.error).toBeUndefined();
    expect(stderr).not.toHaveBeenCalled();

    expect(getErrorTrace(error)).toMatchObject({
      method: 'BookingService.create',
      lastStep: 'validate',
    });
    expect(wasErrorLoggedByTrace(error)).toBe(true);
  });

  it('logs 5xx errors with a full stack and prevents duplicates', () => {
    const { stderr } = captureOutput();
    const frame = createTraceFrame({
      className: 'BookingService',
      methodName: 'create',
    });
    const error = new Error('Database exploded');

    runWithTraceFrame(frame, () => {
      logStep('persist_booking');
      logTraceError(frame, error, 9);
      // A nested trace/filter must not write the same error again.
      logTraceError(frame, error, 10);
    });

    const errors = records(stderr).filter((r) => r.event === 'trace.error');
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({
      level: 'error',
      step: 'persist_booking',
      elapsedMs: expect.any(Number),
    });
    expect(errors[0].error.stack).toContain('Database exploded');
  });

  it('does not report a recovered failure twice', () => {
    const { stderr } = captureOutput();
    const frame = createTraceFrame({
      className: 'BookingService',
      methodName: 'create',
    });
    const error = new Error('Provider down');

    runWithTraceFrame(frame, () => {
      logFailure('Provider call recovered', error, { provider: 'razorpay' });
      expect(wasErrorLoggedByTrace(error)).toBe(true);
    });

    expect(records(stderr)).toHaveLength(1);
  });

  it('summarizes values without leaking large payloads', () => {
    expect(summarizeValue('x'.repeat(300))).toHaveLength(241);
    expect(summarizeValue(new Date('2026-01-01T00:00:00.000Z'))).toBe(
      '2026-01-01T00:00:00.000Z',
    );
    expect(summarizeValue(Buffer.alloc(8))).toBe('[Buffer 8 bytes]');
    expect(summarizeValue([1, 2, 3, 4])).toEqual({
      type: 'array',
      length: 4,
      sample: [1, 2, 3],
    });
    expect(
      summarizeValue({ id: 'a', password: 'secret', nested: { deep: true } }),
    ).toEqual({
      type: 'object',
      keys: ['id', 'password', 'nested'],
      fields: { id: 'a' },
    });
  });

  it('maps positional arguments to parameter names', () => {
    expect(
      summarizeArgs(['u-1', 42, { id: 'sr-1' }], ['userId', 'count']),
    ).toEqual({
      userId: 'u-1',
      count: 42,
      arg2: { type: 'object', keys: ['id'], fields: { id: 'sr-1' } },
    });
  });
});
