import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { runWithRequestContext } from '../context/request-context';

export type CorrelatedRequest = Request & {
  requestId?: string;
  correlationId?: string;
};

function readHeader(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed.slice(0, 128) : undefined;
}

/**
 * Gives every request a request id and a correlation id.
 *
 * - `X-Request-Id` is unique to this HTTP call and is echoed back.
 * - `X-Correlation-Id` groups a whole workflow (client retries, webhook, queue
 *   job) and is reused when the caller supplies one.
 *
 * Both ids are stored in AsyncLocalStorage so every service log line, Prisma
 * query and outbound call can be traced back to the originating request.
 */
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const incomingRequestId = readHeader(req.headers['x-request-id']);
    const incomingCorrelationId = readHeader(req.headers['x-correlation-id']);

    const requestId = incomingRequestId ?? randomUUID();
    const correlationId = incomingCorrelationId ?? requestId;

    const correlated = req as CorrelatedRequest;
    correlated.requestId = requestId;
    correlated.correlationId = correlationId;

    res.setHeader('X-Request-Id', requestId);
    res.setHeader('X-Correlation-Id', correlationId);

    runWithRequestContext(
      {
        requestId,
        correlationId,
        method: req.method,
        path: (req.originalUrl ?? req.url ?? '').split('?')[0],
        startedAt: Date.now(),
        depth: 0,
      },
      () => next(),
    );
  }
}
