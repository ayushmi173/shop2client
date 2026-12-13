import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { createLogger } from '../logger/app-logger';
import { logCore } from '../logger/log-core';
import type { CorrelatedRequest } from '../middleware/request-context.middleware';

type LoggedRequest = Request &
  CorrelatedRequest & {
    user?: { id?: string; role?: string };
  };

/**
 * Logs one record when an API call starts, with the controller method that
 * will run it, and one when it succeeds with the status and duration.
 *
 * Thrown errors are logged once by GlobalExceptionFilter with the stack trace,
 * so this interceptor must not log them again. Error responses still carry the
 * total duration because the filter reads `startedAt` from the request context.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = createLogger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<LoggedRequest>();
    const response = http.getResponse<Response>();
    const startedAt = process.hrtime.bigint();

    const method = request.method;
    const path = (request.originalUrl ?? request.url ?? '').split('?')[0];
    const handler = `${context.getClass()?.name ?? 'Unknown'}.${
      context.getHandler()?.name ?? 'handler'
    }`;

    if (!logCore.getConfig().logHttpRequests) {
      return next.handle();
    }

    this.logger.info('Request started', {
      event: 'http.request.start',
      method,
      path,
      handler,
      userId: request.user?.id,
      role: request.user?.role,
      requestId: request.requestId,
      correlationId: request.correlationId,
    });

    return next.handle().pipe(
      tap(() => {
        const durationMs =
          Number(process.hrtime.bigint() - startedAt) / 1_000_000;
        const rounded = Math.round(durationMs * 100) / 100;
        const status = response.statusCode;
        const slow = durationMs >= logCore.getConfig().slowRequestMs;
        const userId = request.user?.id;

        const meta = {
          event: 'http.request.complete',
          method,
          path,
          handler,
          status,
          durationMs: rounded,
          slow,
          userId,
          role: request.user?.role,
          requestId: request.requestId,
          correlationId: request.correlationId,
        };

        if (status >= 400) {
          // A 4xx/5xx returned without throwing is unusual; surface it.
          this.logger.warn('Request completed with error status', meta);
        } else if (slow) {
          this.logger.warn('Slow request', meta);
        } else {
          this.logger.info('Request completed', meta);
        }
      }),
    );
  }
}
