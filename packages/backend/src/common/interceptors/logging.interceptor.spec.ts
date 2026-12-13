import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';
import { LoggingInterceptor } from './logging.interceptor';
import { logCore } from '../logger/log-core';

function httpContext(options: {
  statusCode?: number;
  userId?: string;
  throwError?: boolean;
}): { context: ExecutionContext; request: any; response: any } {
  const request = {
    method: 'GET',
    originalUrl: '/api/v1/workers?city=Mumbai',
    url: '/api/v1/workers?city=Mumbai',
    requestId: 'req-1',
    correlationId: 'corr-1',
    user: options.userId ? { id: options.userId, role: 'USER' } : undefined,
  };
  const response = { statusCode: options.statusCode ?? 200 };

  const context = {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
    getClass: () => ({ name: 'WorkersController' }),
    getHandler: () => ({ name: 'findAll' }),
  } as unknown as ExecutionContext;

  return { context, request, response };
}

describe('LoggingInterceptor', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.LOG_LEVEL = 'debug';
    process.env.LOG_HTTP_REQUESTS = 'true';
    logCore.refresh();
    jest.spyOn(logCore, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    logCore.refresh();
    jest.restoreAllMocks();
  });

  it('logs a start and completion record with method, path and duration', async () => {
    const { context } = httpContext({ userId: 'user-1' });
    const next: CallHandler = { handle: () => of({ ok: true }) };

    await lastValueFrom(new LoggingInterceptor().intercept(context, next));

    expect(logCore.log).toHaveBeenCalledTimes(2);

    const [startLevel, startContext, startMessage, startMeta] = (
      logCore.log as jest.Mock
    ).mock.calls[0];
    expect(startLevel).toBe('info');
    expect(startContext).toBe('HTTP');
    expect(startMessage).toBe('Request started');
    expect(startMeta).toMatchObject({
      method: 'GET',
      path: '/api/v1/workers',
      handler: 'WorkersController.findAll',
      correlationId: 'corr-1',
    });

    const [, , completeMessage, completeMeta] = (
      logCore.log as jest.Mock
    ).mock.calls[1];
    expect(completeMessage).toBe('Request completed');
    expect(completeMeta).toMatchObject({
      status: 200,
      path: '/api/v1/workers',
      userId: 'user-1',
      correlationId: 'corr-1',
    });
    expect(typeof completeMeta.durationMs).toBe('number');
  });

  it('warns when a response completes with an error status', async () => {
    const { context } = httpContext({ statusCode: 404 });
    const next: CallHandler = { handle: () => of({ ok: false }) };

    await lastValueFrom(new LoggingInterceptor().intercept(context, next));

    const [level, , message] = (logCore.log as jest.Mock).mock.calls[1];
    expect(level).toBe('warn');
    expect(message).toBe('Request completed with error status');
  });

  it('does not double-log thrown errors', async () => {
    const { context } = httpContext({});
    const next: CallHandler = {
      handle: () => throwError(() => new Error('boom')),
    };

    await expect(
      lastValueFrom(new LoggingInterceptor().intercept(context, next)),
    ).rejects.toThrow('boom');

    expect(logCore.log).toHaveBeenCalledTimes(1);
  });

  it('skips request logging when disabled', async () => {
    process.env.LOG_HTTP_REQUESTS = 'false';
    logCore.refresh();

    const { context } = httpContext({});
    const next: CallHandler = { handle: () => of({ ok: true }) };

    await lastValueFrom(new LoggingInterceptor().intercept(context, next));

    expect(logCore.log).not.toHaveBeenCalled();
  });
});
