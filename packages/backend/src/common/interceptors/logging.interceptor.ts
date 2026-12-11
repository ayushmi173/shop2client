import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { createLogger } from '../logger/app-logger';

/** Requests slower than this are logged as warnings. */
const SLOW_REQUEST_MS = 1_000;

type LoggedRequest = Request & {
  requestId?: string;
  user?: { id?: string; role?: string };
};

/**
 * Logs one line when an API call starts, with the controller method that will
 * run it, and one line when it finishes with the status and duration.
 * Failed calls are logged by GlobalExceptionFilter with the stack trace, so
 * this interceptor only logs successful responses and avoids double logging.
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
    const startedAt = Date.now();

    const method = request.method;
    const path = (request.originalUrl ?? request.url ?? '').split('?')[0];
    const handler = `${context.getClass()?.name ?? 'Unknown'}.${
      context.getHandler()?.name ?? 'handler'
    }`;

    this.logger.log(`▶ ${method} ${path} → ${handler}`);

    return next.handle().pipe(
      tap(() => {
        const durationMs = Date.now() - startedAt;
        const status = response.statusCode;
        const line = this.formatLine(request, status, durationMs);

        if (durationMs >= SLOW_REQUEST_MS) {
          this.logger.warn(`${line} (slow)`);
        } else {
          this.logger.log(line);
        }
      }),
    );
  }

  private formatLine(
    request: LoggedRequest,
    status: number,
    durationMs: number,
  ): string {
    const method = request.method;
    const path = (request.originalUrl ?? request.url ?? '').split('?')[0];
    const user = request.user?.id
      ? `${request.user.id}${request.user.role ? `/${request.user.role}` : ''}`
      : 'anonymous';

    return `◀ ${method} ${path} ${status} ${durationMs}ms user=${user}`;
  }
}
