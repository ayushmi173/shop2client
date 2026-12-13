import { Injectable, type LoggerService as NestLoggerService } from '@nestjs/common';
import { AppLogger } from './app-logger';
import { logCore, type LogMeta } from './log-core';
import type { LogLevel } from './log.config';

interface ParsedParams {
  context: string;
  meta?: LogMeta;
  stack?: string;
}

/**
 * Central logger, injectable anywhere in Nest.
 *
 * It also implements Nest's `LoggerService` so the framework itself (route
 * mapping, guards, startup) emits the same structured records as application
 * code instead of plain text through the default logger.
 */
@Injectable()
export class LoggerService implements NestLoggerService {
  /** Re-read logging environment variables (called after config loads). */
  refresh(): void {
    logCore.refresh();
  }

  forContext(context: string): AppLogger {
    return new AppLogger(context);
  }

  log(message: unknown, ...optionalParams: unknown[]): void {
    this.write('info', 'Nest', message, optionalParams);
  }

  info(message: unknown, ...optionalParams: unknown[]): void {
    this.write('info', 'Nest', message, optionalParams);
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    this.write('warn', 'Nest', message, optionalParams);
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    this.write('debug', 'Nest', message, optionalParams);
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.write('debug', 'Nest', message, optionalParams);
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    const parsed = this.parse(optionalParams);
    let error: { name: string; message: string; stack: string } | undefined;

    if (parsed.stack) {
      // Nest passes the stack as a string. The first line usually contains the
      // real error name and message, which are more useful than the log text.
      const firstLine = parsed.stack.split('\n')[0] ?? '';
      const match = /^([\w.]*Error):\s*(.*)$/.exec(firstLine);
      error = {
        name: match?.[1] || 'Error',
        message: match?.[2] || String(message),
        stack: parsed.stack,
      };
    }

    logCore.log('error', parsed.context, message, parsed.meta, error);
  }

  fatal(message: unknown, ...optionalParams: unknown[]): void {
    const parsed = this.parse(optionalParams);
    logCore.log('fatal', parsed.context, message, parsed.meta, parsed.stack);
  }

  private write(
    level: LogLevel,
    defaultContext: string,
    message: unknown,
    optionalParams: unknown[],
  ): void {
    const parsed = this.parse(optionalParams);
    logCore.log(level, parsed.context || defaultContext, message, parsed.meta);
  }

  /**
   * Nest passes `(message, context)` for info/warn/debug and
   * `(message, stack, context)` for errors. Objects are treated as metadata so
   * callers can attach structured fields without a second API.
   */
  private parse(optionalParams: unknown[]): ParsedParams {
    const result: ParsedParams = { context: 'Nest' };
    const strings: string[] = [];
    const meta: LogMeta = {};

    for (const param of optionalParams) {
      if (typeof param === 'string') {
        strings.push(param);
      } else if (param && typeof param === 'object') {
        Object.assign(meta, param);
      }
    }

    // A stack trace is the multi-line string; the last plain string is context.
    const stackIndex = strings.findIndex((value) =>
      /\n\s+at\s/.test(value),
    );
    if (stackIndex >= 0) {
      result.stack = strings.splice(stackIndex, 1)[0];
    }
    if (strings.length > 0) {
      result.context = strings[strings.length - 1];
    }
    if (Object.keys(meta).length > 0) result.meta = meta;
    return result;
  }
}

/** Factory for `NestFactory.create({ logger })`, before DI is available. */
export function createNestLogger(): LoggerService {
  return new LoggerService();
}
