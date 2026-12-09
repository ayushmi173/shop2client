import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { runWithRequestContext } from '../context/request-context';

/**
 * Gives every request a correlation id. The id is echoed in the
 * `X-Request-Id` response header and in every log line for that request, so a
 * client error report can be traced to the exact server logs.
 * It also starts the request context that every service log line reads.
 */
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const incoming = req.headers['x-request-id'];
    const requestId =
      typeof incoming === 'string' && incoming.trim().length > 0
        ? incoming.trim().slice(0, 100)
        : randomUUID();

    (req as Request & { requestId?: string }).requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    runWithRequestContext(
      {
        requestId,
        method: req.method,
        path: (req.originalUrl ?? req.url ?? '').split('?')[0],
        depth: 0,
      },
      () => next(),
    );
  }
}
