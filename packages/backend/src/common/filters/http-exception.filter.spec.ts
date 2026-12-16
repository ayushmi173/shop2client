import type { ArgumentsHost } from '@nestjs/common';
import { HttpException, HttpStatus } from '@nestjs/common';
import { GlobalExceptionFilter } from './http-exception.filter';
import { logCore } from '../logger/log-core';

function hostFor(request: any, response: any): ArgumentsHost {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;
}

function responseMock(statusCode = 200) {
  const response: any = {
    headersSent: false,
    statusCode,
    status: jest.fn(() => response),
    json: jest.fn(() => response),
  };
  return response;
}

function requestMock() {
  return {
    method: 'POST',
    url: '/api/v1/auth/verify?x=1',
    originalUrl: '/api/v1/auth/verify?x=1',
    requestId: 'req-9',
    correlationId: 'corr-9',
    user: { id: 'user-9', role: 'USER' },
  };
}

describe('GlobalExceptionFilter', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.LOG_LEVEL = 'debug';
    process.env.NODE_ENV = 'test';
    logCore.refresh();
    jest.spyOn(logCore, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    logCore.refresh();
    jest.restoreAllMocks();
  });

  it('returns a 4xx error and logs a single warning without a stack', () => {
    const request = requestMock();
    const response = responseMock();
    const filter = new GlobalExceptionFilter();

    filter.catch(
      new HttpException(
        { message: 'Phone number is invalid', code: 'INVALID_PHONE' },
        HttpStatus.BAD_REQUEST,
      ),
      hostFor(request, response),
    );

    expect(response.status).toHaveBeenCalledWith(400);
    const body = response.json.mock.calls[0][0];
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('INVALID_PHONE');
    expect(body.requestId).toBe('req-9');
    expect(body.correlationId).toBe('corr-9');

    const [level, context, message, meta] = (logCore.log as jest.Mock).mock
      .calls[0];
    expect(level).toBe('warn');
    expect(context).toBe('GlobalExceptionFilter');
    expect(message).toContain('Phone number is invalid');
    expect(meta).toMatchObject({
      method: 'POST',
      path: '/api/v1/auth/verify',
      status: 400,
      requestId: 'req-9',
    });
    expect((logCore.log as jest.Mock).mock.calls[0]).toHaveLength(4);
  });

  it('preserves the original error when logging a 5xx', () => {
    const request = requestMock();
    const response = responseMock();
    const filter = new GlobalExceptionFilter();
    const error = new Error('unexpected explosion');

    filter.catch(error, hostFor(request, response));

    expect(response.status).toHaveBeenCalledWith(500);
    const call = (logCore.log as jest.Mock).mock.calls[0];
    expect(call[0]).toBe('error');
    expect(call[1]).toBe('GlobalExceptionFilter');
    expect(call[2]).toBe('Request failed');
    expect(call[4]).toBe(error);
  });

  it('maps Prisma unique-constraint errors to 409', () => {
    const request = requestMock();
    const response = responseMock();
    const filter = new GlobalExceptionFilter();
    const prismaError = {
      name: 'PrismaClientKnownRequestError',
      code: 'P2002',
      clientVersion: '5.7.0',
      message: 'Unique constraint failed on the fields: (`phone`)',
    };

    filter.catch(prismaError, hostFor(request, response));

    expect(response.status).toHaveBeenCalledWith(409);
    const body = response.json.mock.calls[0][0];
    expect(body.error.code).toBe('DUPLICATE_RECORD');
    expect(JSON.stringify(body)).not.toContain('Unique constraint');

    const call = (logCore.log as jest.Mock).mock.calls[0];
    expect(call[0]).toBe('warn');
    expect(call[4]).toBeUndefined();
    expect(call[3]).toMatchObject({ prismaCode: 'P2002' });
  });

  it('hides internal details for 5xx responses in production', () => {
    process.env.NODE_ENV = 'production';
    const request = requestMock();
    const response = responseMock();
    const filter = new GlobalExceptionFilter();

    filter.catch(
      new HttpException(
        { message: 'connection string leaked', details: { host: 'db' } },
        500,
      ),
      hostFor(request, response),
    );

    const body = response.json.mock.calls[0][0];
    expect(body.error.message).toBe('An unexpected error occurred');
    expect(body.error.details).toBeUndefined();
  });

  it('does not write after headers were sent', () => {
    const request = requestMock();
    const response = responseMock();
    response.headersSent = true;
    const filter = new GlobalExceptionFilter();

    filter.catch(new Error('late error'), hostFor(request, response));

    expect(response.status).not.toHaveBeenCalled();
    expect(response.json).not.toHaveBeenCalled();
  });
});
