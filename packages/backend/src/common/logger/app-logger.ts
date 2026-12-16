import { getRequestContext } from '../context/request-context';
import { logCore, type LogMeta } from './log-core';

/**
 * Structured logger with the request context added to every line.
 *
 * Kept as a small façade over {@link logCore} so the ~30 existing
 * `createLogger()` call sites keep working while gaining structured fields,
 * redaction and environment-aware levels.
 *
 * Background work (queues, startup) is tagged with its job/correlation id
 * instead of a request id.
 */
export class AppLogger {
  constructor(
    private readonly name: string,
    private readonly bindings: LogMeta = {},
  ) {}

  info(message: unknown, meta?: LogMeta): void {
    logCore.log('info', this.name, message, this.merge(meta));
  }

  log(message: unknown, meta?: LogMeta): void {
    this.info(message, meta);
  }

  warn(message: unknown, meta?: LogMeta): void {
    logCore.log('warn', this.name, message, this.merge(meta));
  }

  debug(message: unknown, meta?: LogMeta): void {
    logCore.log('debug', this.name, message, this.merge(meta));
  }

  verbose(message: unknown, meta?: LogMeta): void {
    this.debug(message, meta);
  }

  fatal(message: unknown, meta?: LogMeta, error?: unknown): void {
    logCore.log('fatal', this.name, message, this.merge(meta), error);
  }

  /**
   * `error('msg', err)` keeps the original stack, while `error('msg', meta)`
   * attaches structured fields. Passing a stack string is also supported for
   * backwards compatibility with the old logger.
   */
  error(message: unknown, errorOrMeta?: unknown, meta?: LogMeta): void {
    if (isErrorLike(errorOrMeta)) {
      logCore.log('error', this.name, message, this.merge(meta), errorOrMeta);
      return;
    }

    if (typeof errorOrMeta === 'string') {
      // A real stack has frame lines; a plain message is kept as a reason so
      // dashboards do not mistake it for a stack trace.
      if (/\n\s+at\s/.test(errorOrMeta)) {
        logCore.log('error', this.name, message, this.merge(meta), {
          name: 'Error',
          message,
          stack: errorOrMeta,
        });
      } else {
        logCore.log(
          'error',
          this.name,
          message,
          this.merge({
            ...(meta ?? {}),
            reason: errorOrMeta,
          }),
        );
      }
      return;
    }

    const merged = this.merge(
      errorOrMeta && typeof errorOrMeta === 'object'
        ? (errorOrMeta as LogMeta)
        : meta,
    );
    logCore.log('error', this.name, message, merged);
  }

  /** Returns a logger that always includes the given fields. */
  child(bindings: LogMeta): AppLogger {
    return new AppLogger(this.name, { ...this.bindings, ...bindings });
  }

  private merge(meta?: LogMeta): LogMeta | undefined {
    if (!meta) {
      return Object.keys(this.bindings).length > 0
        ? { ...this.bindings }
        : undefined;
    }
    return { ...this.bindings, ...meta };
  }
}

/** The tag that starts a human-readable line: `[req=abc user=u_1] `. */
export function prefix(): string {
  const context = getRequestContext();
  if (!context) return '[bg] ';
  const user = context.userId ? ` user=${context.userId}` : '';
  const correlation =
    context.correlationId && context.correlationId !== context.requestId
      ? ` corr=${context.correlationId}`
      : '';
  return `[req=${context.requestId}${correlation}${user}] `;
}

/**
 * Errors are not always `instanceof Error` (Prisma throws duck-typed objects
 * with a `code` and `clientVersion`), so detect the common error shapes before
 * treating the second argument as structured metadata.
 */
function isErrorLike(value: unknown): boolean {
  if (value instanceof Error) return true;
  if (!value || typeof value !== 'object') return false;
  const candidate = value as { name?: unknown; stack?: unknown };
  if (typeof candidate.stack === 'string') return true;
  return typeof candidate.name === 'string' && /Error$/.test(candidate.name);
}

const cache = new Map<string, AppLogger>();

/** Returns one cached logger for a module name. */
export function createLogger(name: string): AppLogger {
  let logger = cache.get(name);
  if (!logger) {
    logger = new AppLogger(name);
    cache.set(name, logger);
  }
  return logger;
}
