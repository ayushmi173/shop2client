import {
  createBackgroundContext,
  getCorrelationId,
  getRequestContext,
  getRequestId,
  runWithBackgroundContext,
  runWithRequestContext,
  setRequestUser,
} from './request-context';

describe('request-context', () => {
  const base = {
    requestId: 'req-1',
    correlationId: 'corr-1',
    method: 'GET',
    path: '/api/v1/test',
    depth: 0,
  };

  it('exposes the context inside the callback only', () => {
    expect(getRequestContext()).toBeUndefined();
    runWithRequestContext(base, () => {
      expect(getRequestContext()?.requestId).toBe('req-1');
      expect(getCorrelationId()).toBe('corr-1');
      expect(getRequestId()).toBe('req-1');
    });
    expect(getRequestContext()).toBeUndefined();
  });

  it('propagates the correlation id across async hops', async () => {
    await runWithRequestContext(base, async () => {
      await Promise.resolve();
      await new Promise((resolve) => setTimeout(resolve, 1));
      expect(getCorrelationId()).toBe('corr-1');
    });
  });

  it('adds the user once the token is validated', () => {
    runWithRequestContext(base, () => {
      setRequestUser('user-1', 'WORKER');
      expect(getRequestContext()?.userId).toBe('user-1');
      expect(getRequestContext()?.role).toBe('WORKER');
    });
  });

  it('builds a background context that reuses the caller correlation id', () => {
    const context = createBackgroundContext({
      jobId: '42',
      jobName: 'send-otp-sms',
      attempt: 2,
      correlationId: 'corr-from-http',
    });

    expect(context.requestId).toBe('job-42');
    expect(context.correlationId).toBe('corr-from-http');
    expect(context.method).toBe('JOB');
    expect(context.jobId).toBe('42');
    expect(context.attempt).toBe(2);
  });

  it('runs background work with its own request id', () => {
    runWithBackgroundContext({ jobName: 'recurring-due' }, () => {
      const context = getRequestContext();
      expect(context?.method).toBe('JOB');
      expect(context?.jobName).toBe('recurring-due');
      expect(context?.correlationId).toBeTruthy();
    });
  });
});
