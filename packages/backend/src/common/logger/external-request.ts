import { createLogger, type AppLogger } from './app-logger';
import { logCore, type LogMeta } from './log-core';
import { roundMs, startTimer } from './timer';

/**
 * Shared instrumentation for outbound integrations.
 *
 * Every call logs one start record, one response/timing record and a failure
 * only when it actually fails. URLs are reduced to host + path, and headers,
 * bodies, tokens and payment payloads are never logged.
 */
export interface ExternalCallContext {
  provider: string;
  /** Short operation name, e.g. `payments.fetch`. */
  operation: string;
  method?: string;
  url?: string;
  host?: string;
  timeoutMs?: number;
  attempt?: number;
  maxAttempts?: number;
  /** Optional already-redacted business identifiers. */
  meta?: LogMeta;
  logger?: AppLogger;
  /** Context name when no logger is supplied. */
  context?: string;
}

function targetOf(ctx: ExternalCallContext): {
  host?: string;
  path?: string;
} {
  if (ctx.url) {
    try {
      const parsed = new URL(ctx.url);
      return { host: parsed.host, path: parsed.pathname };
    } catch {
      // Fall through to an explicitly supplied host.
    }
  }
  return { host: ctx.host };
}

function isAbortOrTimeout(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as {
    name?: unknown;
    code?: unknown;
    cause?: { code?: unknown; name?: unknown };
  };
  return (
    candidate.name === 'AbortError' ||
    candidate.name === 'TimeoutError' ||
    candidate.code === 'ETIMEDOUT' ||
    candidate.cause?.code === 'ETIMEDOUT' ||
    candidate.cause?.name === 'TimeoutError'
  );
}

function loggerFor(ctx: ExternalCallContext): AppLogger {
  return ctx.logger ?? createLogger(ctx.context ?? 'ExternalAPI');
}

function baseMeta(ctx: ExternalCallContext): LogMeta {
  const target = targetOf(ctx);
  return {
    provider: ctx.provider,
    operation: ctx.operation,
    ...(ctx.method ? { method: ctx.method } : {}),
    ...(target.host ? { host: target.host } : {}),
    ...(target.path ? { path: target.path } : {}),
    ...(ctx.timeoutMs !== undefined ? { timeoutMs: ctx.timeoutMs } : {}),
    ...(ctx.attempt !== undefined ? { attempt: ctx.attempt } : {}),
    ...(ctx.maxAttempts !== undefined
      ? { maxAttempts: ctx.maxAttempts }
      : {}),
    ...(ctx.meta ?? {}),
  };
}

export function logExternalStart(ctx: ExternalCallContext): void {
  loggerFor(ctx).debug(`${ctx.provider} ${ctx.operation} started`, {
    event: 'external.request.start',
    ...baseMeta(ctx),
  });
}

export function logExternalResponse(
  ctx: ExternalCallContext,
  options: {
    status?: number;
    ok: boolean;
    durationMs: number;
    result?: unknown;
  },
): void {
  const logger = loggerFor(ctx);
  const slow = options.durationMs >= logCore.getConfig().slowExternalMs;
  const meta = {
    event: options.ok
      ? slow
        ? 'external.request.slow'
        : 'external.request'
      : 'external.request.rejected',
    ...baseMeta(ctx),
    ...(options.status !== undefined ? { status: options.status } : {}),
    durationMs: roundMs(options.durationMs),
    ...(slow ? { slow: true } : {}),
    ...(options.result !== undefined
      ? { metadata: { result: options.result } }
      : {}),
  };

  if (!options.ok) {
    logger.warn(`${ctx.provider} ${ctx.operation} returned an error`, meta);
  } else if (slow) {
    logger.warn(`${ctx.provider} ${ctx.operation} was slow`, meta);
  } else {
    logger.debug(`${ctx.provider} ${ctx.operation} completed`, meta);
  }
}

export function logExternalFailure(
  ctx: ExternalCallContext,
  error: unknown,
  durationMs: number,
): void {
  loggerFor(ctx).error(`${ctx.provider} ${ctx.operation} failed`, error, {
    event: 'external.request.failed',
    ...baseMeta(ctx),
    durationMs: roundMs(durationMs),
  });
}

export function logExternalTimeout(
  ctx: ExternalCallContext,
  durationMs: number,
): void {
  loggerFor(ctx).warn(`${ctx.provider} ${ctx.operation} timed out`, {
    event: 'external.request.timeout',
    ...baseMeta(ctx),
    durationMs: roundMs(durationMs),
  });
}

export function logExternalRetry(
  ctx: ExternalCallContext,
  options: {
    attempt: number;
    maxAttempts: number;
    delayMs: number;
    error?: unknown;
  },
): void {
  const logger = loggerFor(ctx);
  if (options.error) {
    logger.warn(`${ctx.provider} ${ctx.operation} failed; retrying`, {
      event: 'external.request.retry',
      ...baseMeta(ctx),
      attempt: options.attempt,
      maxAttempts: options.maxAttempts,
      delayMs: options.delayMs,
      errorName:
        options.error instanceof Error
          ? options.error.name
          : String((options.error as { name?: unknown })?.name ?? 'Error'),
    });
  } else {
    logger.debug(`${ctx.provider} ${ctx.operation} retry scheduled`, {
      event: 'external.request.retry',
      ...baseMeta(ctx),
      attempt: options.attempt,
      maxAttempts: options.maxAttempts,
      delayMs: options.delayMs,
    });
  }
}

/** `fetch` with provider/status/latency logging and no request-body logging. */
export async function loggedFetch(
  ctx: ExternalCallContext & { url: string; init?: RequestInit },
): Promise<Response> {
  const method = ctx.method ?? ctx.init?.method ?? 'GET';
  const enriched: ExternalCallContext = { ...ctx, method };
  const timer = startTimer();
  logExternalStart(enriched);

  try {
    const response = await fetch(ctx.url, ctx.init);
    const durationMs = roundMs(timer.elapsed());
    logExternalResponse(enriched, {
      status: response.status,
      ok: response.ok,
      durationMs,
    });
    return response;
  } catch (error) {
    const durationMs = roundMs(timer.elapsed());
    if (isAbortOrTimeout(error)) {
      logExternalTimeout(enriched, durationMs);
    } else {
      logExternalFailure(enriched, error, durationMs);
    }
    throw error;
  }
}

/**
 * Wrap an SDK call (Razorpay, etc.) with the same start/success/failure
 * lifecycle. Pass `summarize` to expose only safe result fields.
 */
export async function runExternalCall<T>(
  ctx: ExternalCallContext,
  task: () => Promise<T>,
  summarize?: (value: T) => unknown,
): Promise<T> {
  const timer = startTimer();
  logExternalStart(ctx);
  try {
    const result = await task();
    const durationMs = roundMs(timer.elapsed());
    logExternalResponse(ctx, {
      ok: true,
      durationMs,
      result: summarize ? summarize(result) : undefined,
    });
    return result;
  } catch (error) {
    const durationMs = roundMs(timer.elapsed());
    if (isAbortOrTimeout(error)) {
      logExternalTimeout(ctx, durationMs);
    } else {
      logExternalFailure(ctx, error, durationMs);
    }
    throw error;
  }
}
