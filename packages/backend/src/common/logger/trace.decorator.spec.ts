import { runWithRequestContext } from '../context/request-context';
import { logCore } from './log-core';
import { Trace } from './trace.decorator';
import { wasErrorLoggedByTrace } from './trace-context';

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

class CheckoutService {
  @Trace('Charging the customer')
  async charge(userId: string, amount: number): Promise<{ id: string }> {
    return { id: `pay_${userId}_${amount}` };
  }

  @Trace()
  async failWith500(): Promise<void> {
    throw new Error('gateway exploded');
  }

  @Trace()
  async failWith400(): Promise<void> {
    throw Object.assign(new Error('bad request'), { status: 400 });
  }

  @Trace()
  async nestedFailure(): Promise<void> {
    await this.failWith500();
  }

  @Trace()
  syncThrow(): void {
    throw new Error('sync boom');
  }
}

describe('@Trace', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.LOG_LEVEL = 'debug';
    process.env.LOG_FORMAT = 'json';
    process.env.NODE_ENV = 'test';
    process.env.LOG_TRACE_ARGS = 'true';
    process.env.LOG_TRACE_RESULTS = 'true';
    logCore.refresh();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    logCore.refresh();
    jest.restoreAllMocks();
  });

  it('logs start, arguments, result and duration', async () => {
    const { stdout } = captureOutput();
    const service = new CheckoutService();

    await runWithRequestContext(
      {
        requestId: 'req-1',
        correlationId: 'corr-1',
        method: 'POST',
        path: '/api/v1/checkout',
        depth: 0,
      },
      () => service.charge('u-1', 500),
    );

    const output = records(stdout);
    const start = output.find((r) => r.event === 'trace.start');
    const end = output.find((r) => r.event === 'trace.end');

    expect(start).toMatchObject({
      serviceMethod: 'CheckoutService.charge',
      description: 'Charging the customer',
      traceId: 'corr-1',
      metadata: { args: { userId: 'u-1', amount: 500 } },
    });
    expect(end).toMatchObject({
      serviceMethod: 'CheckoutService.charge',
      traceId: 'corr-1',
      metadata: {
        result: {
          type: 'object',
          keys: ['id'],
          fields: { id: 'pay_u-1_500' },
        },
      },
    });
    expect(typeof end?.durationMs).toBe('number');
  });

  it('can disable argument and result logging', async () => {
    const { stdout } = captureOutput();

    class QuietService {
      @Trace({ logArgs: false, logResult: false })
      async ping(userId: string): Promise<string> {
        return userId;
      }
    }

    await new QuietService().ping('u-1');

    const output = records(stdout);
    expect(
      output.find((r) => r.event === 'trace.start')?.metadata,
    ).toBeUndefined();
    expect(
      output.find((r) => r.event === 'trace.end')?.metadata,
    ).toBeUndefined();
  });

  it('logs a 5xx error once even through nested decorated calls', async () => {
    const { stderr } = captureOutput();
    const service = new CheckoutService();

    await expect(service.nestedFailure()).rejects.toThrow('gateway exploded');

    const errors = records(stderr).filter((r) => r.event === 'trace.error');
    expect(errors).toHaveLength(1);
    expect(errors[0].serviceMethod).toBe('CheckoutService.failWith500');
    expect(errors[0].error.stack).toContain('gateway exploded');
  });

  it('logs a 4xx error as a warning without writing to stderr', async () => {
    const { stdout, stderr } = captureOutput();
    const service = new CheckoutService();

    await expect(service.failWith400()).rejects.toThrow('bad request');

    const warn = records(stdout).find((r) => r.event === 'trace.error');
    expect(warn).toMatchObject({ level: 'warn', status: 400 });
    expect(warn?.error).toBeUndefined();
    expect(stderr).not.toHaveBeenCalled();
  });

  it('handles synchronous throws', () => {
    const { stderr } = captureOutput();
    const service = new CheckoutService();

    expect(() => service.syncThrow()).toThrow('sync boom');

    const error = records(stderr).find((r) => r.event === 'trace.error');
    expect(error).toMatchObject({
      level: 'error',
      serviceMethod: 'CheckoutService.syncThrow',
    });
  });

  it('marks the error so the global filter does not log it again', async () => {
    captureOutput();
    const service = new CheckoutService();
    let captured: unknown;

    await service.failWith500().catch((error) => {
      captured = error;
    });

    expect(wasErrorLoggedByTrace(captured)).toBe(true);
  });
});
