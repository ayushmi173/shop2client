import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { createLogger } from '../logger/app-logger';
import { getRequestContext } from '../context/request-context';
import {
  getErrorTrace,
  wasErrorLoggedByTrace,
} from '../logger/trace-context';
import type { CorrelatedRequest } from '../middleware/request-context.middleware';

type LoggedRequest = Request &
  CorrelatedRequest & { user?: { id?: string; role?: string } };

// `Error.cause` is typed only in the ES2022 library. The build targets an
// older library, so read it through a cast instead of changing the target.
function readCause(error: unknown): unknown {
  return (error as Error & { cause?: unknown }).cause;
}

interface ClassifiedError {
  status: number;
  message: string | string[];
  code: string;
  details?: unknown;
  /** True when the raw exception must never reach the client. */
  internal: boolean;
  /** Extra fields safe to log (e.g. Prisma code, driver error code). */
  diagnostics?: Record<string, unknown>;
}

const PRISMA_STATUS: Record<string, { status: number; code: string }> = {
  P2000: { status: HttpStatus.BAD_REQUEST, code: 'VALUE_TOO_LONG' },
  P2002: { status: HttpStatus.CONFLICT, code: 'DUPLICATE_RECORD' },
  P2003: { status: HttpStatus.BAD_REQUEST, code: 'FOREIGN_KEY_VIOLATION' },
  P2005: { status: HttpStatus.BAD_REQUEST, code: 'INVALID_DB_VALUE' },
  P2006: { status: HttpStatus.BAD_REQUEST, code: 'INVALID_DB_VALUE' },
  P2011: { status: HttpStatus.BAD_REQUEST, code: 'NULL_CONSTRAINT' },
  P2014: { status: HttpStatus.CONFLICT, code: 'RELATION_VIOLATION' },
  P2025: { status: HttpStatus.NOT_FOUND, code: 'RECORD_NOT_FOUND' },
  P2024: { status: HttpStatus.SERVICE_UNAVAILABLE, code: 'DB_POOL_TIMEOUT' },
  P2028: { status: HttpStatus.CONFLICT, code: 'TRANSACTION_ERROR' },
  P2034: { status: HttpStatus.CONFLICT, code: 'TRANSACTION_CONFLICT' },
  P1001: { status: HttpStatus.SERVICE_UNAVAILABLE, code: 'DB_UNAVAILABLE' },
  P1002: { status: HttpStatus.SERVICE_UNAVAILABLE, code: 'DB_TIMEOUT' },
  P1008: { status: HttpStatus.SERVICE_UNAVAILABLE, code: 'DB_TIMEOUT' },
  P1017: { status: HttpStatus.SERVICE_UNAVAILABLE, code: 'DB_DISCONNECTED' },
};

const DB_DRIVER_STATUS: Record<string, { status: number; code: string }> = {
  ECONNREFUSED: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    code: 'DB_UNAVAILABLE',
  },
  ETIMEDOUT: { status: HttpStatus.SERVICE_UNAVAILABLE, code: 'DB_TIMEOUT' },
  ENOTFOUND: { status: HttpStatus.SERVICE_UNAVAILABLE, code: 'DB_UNAVAILABLE' },
  EHOSTUNREACH: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    code: 'DB_UNAVAILABLE',
  },
  '23505': { status: HttpStatus.CONFLICT, code: 'DUPLICATE_RECORD' },
  '23503': { status: HttpStatus.BAD_REQUEST, code: 'FOREIGN_KEY_VIOLATION' },
};

function errorName(exception: unknown): string {
  if (exception instanceof Error) return exception.name;
  if (exception && typeof exception === 'object' && 'name' in exception) {
    return String((exception as { name: unknown }).name);
  }
  return 'Error';
}

function errorCode(exception: unknown): string | undefined {
  if (!exception || typeof exception !== 'object') return undefined;
  const value = (exception as { code?: unknown }).code;
  return typeof value === 'string' ? value : undefined;
}

function isPrismaError(exception: unknown): boolean {
  if (!exception || typeof exception !== 'object') return false;
  const name = errorName(exception);
  return (
    name.startsWith('PrismaClient') ||
    ('clientVersion' in (exception as Record<string, unknown>) &&
      'code' in (exception as Record<string, unknown>))
  );
}

/**
 * Turns any thrown value into a stable HTTP response while keeping the
 * original error intact for logs. Adding a classification here never mutates
 * or re-wraps the exception, so `instanceof` checks and causes are preserved.
 */
function classify(exception: unknown): ClassifiedError {
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const response = exception.getResponse();

    if (typeof response === 'string') {
      return {
        status,
        message: response,
        code: exception.name.replace(/Exception$/, '').toUpperCase(),
        internal: status >= 500,
        diagnostics: { cause: readCause(exception) },
      };
    }

    if (response && typeof response === 'object') {
      const body = response as {
        message?: string | string[];
        error?: string;
        code?: string;
        errors?: unknown;
        details?: unknown;
        cause?: unknown;
      };
      return {
        status,
        message: body.message ?? exception.message,
        code: body.code ?? body.error ?? 'HTTP_ERROR',
        details: body.errors ?? body.details,
        internal: status >= 500,
        diagnostics: { cause: body.cause ?? readCause(exception) },
      };
    }

    return {
      status,
      message: exception.message,
      code: 'HTTP_ERROR',
      internal: status >= 500,
      diagnostics: { cause: readCause(exception) },
    };
  }

  const code = errorCode(exception);
  const name = errorName(exception);

  if (isPrismaError(exception)) {
    const known = code ? PRISMA_STATUS[code] : undefined;
    if (known) {
      return {
        status: known.status,
        message:
          known.status === HttpStatus.NOT_FOUND
            ? 'The requested record was not found'
            : known.status === HttpStatus.CONFLICT
            ? 'This record already exists'
            : 'The request could not be completed',
        code: known.code,
        internal: known.status >= 500,
        diagnostics: { prismaCode: code },
      };
    }

    if (name.includes('Validation')) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'The request contained invalid data',
        code: 'DATABASE_VALIDATION_ERROR',
        internal: false,
        diagnostics: { prismaCode: code },
      };
    }

    if (name.includes('Initialization')) {
      return {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        message: 'The database is unavailable. Please try again shortly.',
        code: 'DB_UNAVAILABLE',
        internal: true,
        diagnostics: { prismaCode: code },
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'A database error occurred',
      code: 'DATABASE_ERROR',
      internal: true,
      diagnostics: { prismaCode: code },
    };
  }

  if (code && DB_DRIVER_STATUS[code]) {
    const known = DB_DRIVER_STATUS[code];
    return {
      status: known.status,
      message:
        known.status === HttpStatus.SERVICE_UNAVAILABLE
          ? 'The database is unavailable. Please try again shortly.'
          : 'The request could not be completed',
      code: known.code,
      internal: known.status >= 500,
      diagnostics: { driverCode: code },
    };
  }

  if (exception instanceof Error) {
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: exception.message || 'Internal server error',
      code: 'INTERNAL_ERROR',
      internal: true,
      diagnostics: {
        cause: (exception as Error & { cause?: unknown }).cause,
      },
    };
  }

  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    message: 'Internal server error',
    code: 'INTERNAL_ERROR',
    internal: true,
  };
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = createLogger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<LoggedRequest>();

    const classified = classify(exception);
    const requestContext = getRequestContext();
    const method = request.method;
    const path = (request.originalUrl ?? request.url ?? '').split('?')[0];
    const requestId = request.requestId ?? requestContext?.requestId ?? '-';
    const correlationId =
      request.correlationId ?? requestContext?.correlationId ?? requestId;
    const durationMs = requestContext?.startedAt
      ? Date.now() - requestContext.startedAt
      : undefined;

    const isServerError = classified.status >= HttpStatus.INTERNAL_SERVER_ERROR;
    const messageText = Array.isArray(classified.message)
      ? classified.message.join('; ')
      : classified.message;
    const trace = getErrorTrace(exception);
    const alreadyLogged = wasErrorLoggedByTrace(exception);

    const meta = {
      event: 'http.request.error',
      method,
      path,
      status: classified.status,
      code: classified.code,
      durationMs,
      requestId,
      correlationId,
      traceId: correlationId,
      userId: request.user?.id ?? requestContext?.userId,
      role: request.user?.role ?? requestContext?.role,
      errorName: errorName(exception),
      ...(trace
        ? {
            serviceMethod: trace.method,
            className: trace.className,
            methodName: trace.methodName,
            step: trace.lastStep,
            stepIndex: trace.stepIndex,
            stepCount: trace.stepCount,
            elapsedMs: trace.elapsedMs,
          }
        : {}),
      ...(classified.diagnostics ?? {}),
    };

    // A decorated service already logged this error with the method, step and
    // stack. Logging it again here would duplicate the whole section.
    if (!alreadyLogged) {
      if (isServerError) {
        this.logger.error('Request failed', exception, meta);
      } else {
        // 4xx is expected client input; keep one concise line and no stack.
        this.logger.warn(`Request rejected: ${messageText}`, meta);
      }
    }

    if (response.headersSent) {
      return;
    }

    const isProduction =
      process.env.NODE_ENV === 'production' ||
      process.env.ENVIRONMENT === 'production';

    const errorPayload: {
      code: string;
      message: string | string[];
      details?: unknown;
    } = {
      code: classified.code,
      message: classified.message,
      details: classified.details,
    };

    const errorResponse = {
      success: false,
      error: errorPayload,
      timestamp: new Date().toISOString(),
      path: request.url,
      method,
      requestId,
      correlationId,
      traceId: correlationId,
    };

    // Never leak database internals, stack-driven messages or validation
    // payloads from a 5xx in production.
    if (isProduction && isServerError) {
      errorPayload.message = 'An unexpected error occurred';
      delete errorPayload.details;
    }

    response.status(classified.status).json(errorResponse);
  }
}
