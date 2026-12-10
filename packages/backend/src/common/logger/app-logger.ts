import { Logger } from '@nestjs/common';
import { getRequestContext } from '../context/request-context';

/**
 * Nest logger with the request context added to every line:
 * `[req=<id> user=<id>] message`.
 * Background work (queues, startup) is marked `[bg]` instead.
 */
export class AppLogger {
  private readonly logger: Logger;

  constructor(name: string) {
    this.logger = new Logger(name);
  }

  log(message: unknown): void {
    this.logger.log(this.withContext(message));
  }

  warn(message: unknown): void {
    this.logger.warn(this.withContext(message));
  }

  error(message: unknown, stackOrError?: unknown): void {
    this.logger.error(this.withContext(message), this.stackOf(stackOrError));
  }

  debug(message: unknown): void {
    this.logger.debug(this.withContext(message));
  }

  verbose(message: unknown): void {
    this.logger.verbose(this.withContext(message));
  }

  private withContext(message: unknown): string {
    return `${prefix()}${String(message)}`;
  }

  private stackOf(stackOrError: unknown): string | undefined {
    if (!stackOrError) return undefined;
    if (stackOrError instanceof Error) return stackOrError.stack;
    return String(stackOrError);
  }
}

/** The tag that starts every log line: `[req=abc user=u_1] `. */
export function prefix(): string {
  const context = getRequestContext();
  if (!context) return '[bg] ';
  const user = context.userId ? ` user=${context.userId}` : '';
  return `[req=${context.requestId}${user}] `;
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
