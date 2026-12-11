import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { createLogger } from '../logger/app-logger';

type LoggedRequest = Request & { requestId?: string; user?: { id?: string } };

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = createLogger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<LoggedRequest>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let error = 'INTERNAL_ERROR';
    let details: any = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object') {
        const resp = exceptionResponse as any;
        message = resp.message || message;
        error = resp.error || error;
        details = resp.errors || resp.details;
      }
    } else if (exception instanceof Error) {
      message = exception.message;
    }

    const requestId = request.requestId ?? '-';
    const path = (request.originalUrl ?? request.url ?? '').split('?')[0];
    const summary = `✖ ${request.method} ${path} ${status} :: ${
      Array.isArray(message) ? message.join('; ') : message
    }`;

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        summary,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      // 4xx responses are expected client errors; keep them short, no stack.
      this.logger.warn(summary);
    }

    const errorResponse = {
      success: false,
      error: {
        code: error,
        message,
        details,
      },
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      requestId,
    };

    // Don't expose internal details in production
    if (
      process.env.NODE_ENV === 'production' &&
      status === HttpStatus.INTERNAL_SERVER_ERROR
    ) {
      errorResponse.error.message = 'An unexpected error occurred';
      delete errorResponse.error.details;
    }

    response.status(status).json(errorResponse);
  }
}
