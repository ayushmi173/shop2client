import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';
import { getRequestContext } from '../context/request-context';
import { logCore, type LogMeta } from './log-core';
import { roundMs } from './timer';

/**
 * Execution tracing for business methods.
 *
 * `@Trace` opens a frame, step helpers record checkpoints inside that frame,
 * and any error carries the frame summary (class, method, last successful
 * checkpoint, elapsed time) so the exception filter can explain exactly where
 * a request failed. Frames are stored in AsyncLocalStorage, so nested service
 * calls and concurrent requests never mix.
 */

const TRACE_FIELD = Symbol.for('mistripe.trace');

export interface TraceStep {
  /** 1-based position inside the method. */
  index: number;
  /** Stable, machine-friendly checkpoint name. */
  name: string;
  /** Epoch millis when the step was recorded. */
  recordedAt: number;
  /** Time spent since the previous checkpoint. */
  durationMs: number;
  /** Time spent since the method started. */
  elapsedMs: number;
  meta?: LogMeta;
}

export interface TraceFrame {
  id: string;
  /** Correlation id shared by every log line in this workflow. */
  traceId: string;
  className: string;
  methodName: string;
  /** `Class.method`, useful as a single filterable value. */
  method: string;
  description?: string;
  depth: number;
  parent?: TraceFrame;
  startedAt: number;
  lastStepAt: number;
  steps: TraceStep[];
  lastStep?: TraceStep;
  lastStepMeta?: LogMeta;
}

export interface TraceSummary {
  traceId: string;
  className: string;
  methodName: string;
  method: string;
  description?: string;
  depth: number;
  elapsedMs: number;
  stepCount: number;
  lastStep?: string;
  stepIndex?: number;
  lastStepDurationMs?: number;
  /** Names of the most recent checkpoints, oldest first. */
  steps: string[];
  lastStepMeta?: LogMeta;
}

const frameStorage = new AsyncLocalStorage<TraceFrame>();
const loggedErrors = new WeakSet<object>();

function now(): number {
  return Date.now();
}

export function createTraceFrame(options: {
  className: string;
  methodName: string;
  description?: string;
}): TraceFrame {
  const parent = frameStorage.getStore();
  const start = now();
  return {
    id: randomUUID(),
    traceId:
      getRequestContext()?.correlationId ?? parent?.traceId ?? randomUUID(),
    className: options.className,
    methodName: options.methodName,
    method: `${options.className}.${options.methodName}`,
    description: options.description,
    depth: parent ? parent.depth + 1 : 0,
    parent,
    startedAt: start,
    lastStepAt: start,
    steps: [],
  };
}

/** Runs `callback` with `frame` as the active trace. */
export function runWithTraceFrame<T>(frame: TraceFrame, callback: () => T): T {
  return frameStorage.run(frame, callback);
}

/** The innermost trace frame, if a decorated method is running. */
export function getTraceFrame(): TraceFrame | undefined {
  return frameStorage.getStore();
}

/** Snapshot used by error logs, the exception filter and diagnostics. */
export function summarizeTrace(frame: TraceFrame): TraceSummary {
  const elapsedMs = roundMs(now() - frame.startedAt);
  return {
    traceId: frame.traceId,
    className: frame.className,
    methodName: frame.methodName,
    method: frame.method,
    description: frame.description,
    depth: frame.depth,
    elapsedMs,
    stepCount: frame.steps.length,
    lastStep: frame.lastStep?.name,
    stepIndex: frame.lastStep?.index,
    lastStepDurationMs: frame.lastStep?.durationMs,
    steps: frame.steps.slice(-20).map((step) => step.name),
    lastStepMeta: frame.lastStepMeta,
  };
}

/** Current trace summary, or undefined outside a traced method. */
export function getTraceSummary(): TraceSummary | undefined {
  const frame = frameStorage.getStore();
  return frame ? summarizeTrace(frame) : undefined;
}

/** Returns the trace summary attached to an error, if any. */
export function getErrorTrace(error: unknown): TraceSummary | undefined {
  if (!error || typeof error !== 'object') return undefined;
  return (error as Record<symbol, TraceSummary | undefined>)[TRACE_FIELD];
}

/**
 * True when a trace frame already logged this error. Nested decorated methods
 * and the global exception filter use this to avoid duplicate stacks.
 */
export function wasErrorLoggedByTrace(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  return loggedErrors.has(error as object) || Boolean(getErrorTrace(error));
}

function attachTrace(error: unknown, summary: TraceSummary): void {
  if (!error || typeof error !== 'object') return;
  loggedErrors.add(error as object);
  try {
    Object.defineProperty(error, TRACE_FIELD, {
      value: summary,
      configurable: true,
      enumerable: false,
      writable: true,
    });
  } catch {
    // A frozen exception still has its summary in the WeakSet; we simply
    // cannot expose it through the filter. Logging above is unaffected.
  }
}

function errorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const candidate = error as {
    getStatus?: () => unknown;
    status?: unknown;
    statusCode?: unknown;
  };
  if (typeof candidate.getStatus === 'function') {
    const status = Number(candidate.getStatus());
    return Number.isFinite(status) ? status : undefined;
  }
  const status = Number(candidate.status ?? candidate.statusCode);
  return Number.isFinite(status) ? status : undefined;
}

function frameMeta(frame: TraceFrame): LogMeta {
  const request = getRequestContext();
  return {
    traceId: frame.traceId,
    className: frame.className,
    methodName: frame.methodName,
    serviceMethod: frame.method,
    traceDepth: frame.depth,
    ...(request
      ? {
          httpMethod: request.method,
          path: request.path,
        }
      : {}),
  };
}

function humanizeStep(name: string): string {
  const words = name.replace(/[_-]+/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : name;
}

/**
 * Record a checkpoint inside the current traced method. `durationMs` is the
 * time since the previous checkpoint; `elapsedMs` is time since the method
 * started. The checkpoint is kept even when debug logging is off, so a later
 * failure can still report the last successful step.
 */
export function logStep(name: string, meta?: LogMeta): TraceStep | undefined {
  const frame = frameStorage.getStore();
  if (!frame) {
    // A step outside a decorated method is still useful. Use the current
    // correlation id and a neutral context instead of silently dropping it.
    logCore.log('debug', 'Trace', `Step: ${humanizeStep(name)}`, {
      event: 'trace.step',
      phase: 'step',
      step: name,
      traceId: getRequestContext()?.correlationId,
      ...(meta ?? {}),
    });
    return undefined;
  }

  const recordedAt = now();
  const step: TraceStep = {
    index: frame.steps.length + 1,
    name,
    recordedAt,
    durationMs: roundMs(recordedAt - frame.lastStepAt),
    elapsedMs: roundMs(recordedAt - frame.startedAt),
    meta,
  };

  frame.steps.push(step);
  frame.lastStep = step;
  frame.lastStepMeta = meta;
  frame.lastStepAt = recordedAt;

  logCore.log(
    'debug',
    frame.className,
    `Step ${step.index}: ${humanizeStep(name)}`,
    {
      event: 'trace.step',
      phase: 'step',
      ...frameMeta(frame),
      step: step.name,
      stepIndex: step.index,
      durationMs: step.durationMs,
      elapsedMs: step.elapsedMs,
      ...(meta ?? {}),
    },
  );

  return step;
}

/** Log a business success that is worth keeping above debug level. */
export function logSuccess(
  message: string,
  meta?: LogMeta,
  level: 'debug' | 'info' = 'debug',
): void {
  const frame = frameStorage.getStore();
  logCore.log(level, frame?.className ?? 'Trace', message, {
    event: 'trace.success',
    phase: 'success',
    ...(frame ? frameMeta(frame) : {}),
    ...(frame?.lastStep ? { step: frame.lastStep.name } : {}),
    ...(meta ?? {}),
  });
}

/**
 * Log a failure that is caught instead of rethrown. When the error will bubble
 * up, let `@Trace` report it; this helper is for recovered failures.
 */
export function logFailure(
  message: string,
  error: unknown,
  meta?: LogMeta,
): TraceSummary | undefined {
  const frame = frameStorage.getStore();
  const summary = frame ? summarizeTrace(frame) : undefined;
  const status = errorStatus(error);
  const level = status && status < 500 ? 'warn' : 'error';

  logCore.log(
    level,
    frame?.className ?? 'Trace',
    message,
    {
      event: 'trace.failure',
      phase: 'failure',
      ...(summary
        ? {
            traceId: summary.traceId,
            className: summary.className,
            methodName: summary.methodName,
            serviceMethod: summary.method,
            traceDepth: summary.depth,
            step: summary.lastStep,
            stepIndex: summary.stepIndex,
            durationMs: summary.elapsedMs,
            stepCount: summary.stepCount,
          }
        : {}),
      ...(status ? { status } : {}),
      ...(meta ?? {}),
    },
    error,
  );

  if (summary) attachTrace(error, summary);
  return summary;
}

/** Log a measured duration without opening a full trace frame. */
export function logDuration(
  label: string,
  durationMs: number,
  meta?: LogMeta,
): void {
  const frame = frameStorage.getStore();
  logCore.log('debug', frame?.className ?? 'Trace', label, {
    event: 'trace.duration',
    durationMs: roundMs(durationMs),
    ...(frame ? frameMeta(frame) : {}),
    ...(meta ?? {}),
  });
}

/** Start record emitted by `@Trace`. */
export function logTraceStart(frame: TraceFrame, args?: LogMeta): void {
  logCore.log('debug', frame.className, `Starting ${frame.method}()`, {
    event: 'trace.start',
    phase: 'start',
    ...frameMeta(frame),
    ...(frame.description ? { description: frame.description } : {}),
    ...(frame.parent ? { parentMethod: frame.parent.method } : {}),
    ...(args ? { metadata: { args } } : {}),
  });
}

/** Success record emitted by `@Trace`. */
export function logTraceEnd(
  frame: TraceFrame,
  durationMs: number,
  result?: unknown,
): void {
  logCore.log('debug', frame.className, `Finished ${frame.method}()`, {
    event: 'trace.end',
    phase: 'end',
    ...frameMeta(frame),
    durationMs: roundMs(durationMs),
    stepCount: frame.steps.length,
    steps: frame.steps.slice(-20).map((step) => step.name),
    lastStep: frame.lastStep?.name,
    lastStepIndex: frame.lastStep?.index,
    ...(result !== undefined
      ? { metadata: { result: summarizeValue(result) } }
      : {}),
  });
}

/**
 * Failure record emitted by `@Trace`. 4xx errors are expected client input,
 * so they are logged as one concise warning without a stack; 5xx and unknown
 * errors keep the full stack/cause and are logged exactly once.
 */
export function logTraceError(
  frame: TraceFrame,
  error: unknown,
  durationMs: number,
): TraceSummary {
  // Avoid logging the same error twice when `logTraceError` is called
  // directly (outside the `@Trace` decorator, which already deduplicates).
  if (wasErrorLoggedByTrace(error)) {
    return summarizeTrace(frame);
  }

  const summary = summarizeTrace(frame);
  const status = errorStatus(error);
  const isClientError = Boolean(status && status < 500);
  const stepText = summary.lastStep
    ? ` at step "${summary.lastStep}"`
    : ' before the first checklist';

  logCore.log(
    isClientError ? 'warn' : 'error',
    frame.className,
    `${frame.method}() failed${stepText}`,
    {
      event: 'trace.error',
      phase: 'error',
      ...frameMeta(frame),
      step: summary.lastStep,
      stepIndex: summary.stepIndex,
      stepCount: summary.stepCount,
      elapsedMs: summary.elapsedMs,
      durationMs: roundMs(durationMs),
      ...(status ? { status } : {}),
      ...(summary.lastStepMeta ?? {}),
    },
    isClientError ? undefined : error,
  );

  attachTrace(error, summary);
  return summary;
}

/** Compact, log-safe representation of an argument or return value. */
export function summarizeValue(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value.length > 240 ? `${value.slice(0, 240)}…` : value;
  }
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  ) {
    return value;
  }
  if (typeof value === 'function') return '[Function]';
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) return `[Buffer ${value.length} bytes]`;
  if (value instanceof Error) {
    return { name: value.name, message: value.message };
  }
  if (depth >= 2) return '[MaxDepth]';

  if (Array.isArray(value)) {
    return {
      type: 'array',
      length: value.length,
      sample: value
        .slice(0, 3)
        .map((item) => summarizeValue(item, depth + 1)),
    };
  }

  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record);
    const picked: Record<string, unknown> = {};
    for (const key of [
      'id',
      'status',
      'success',
      'count',
      'total',
      'tier',
      'role',
      'amount',
      'currency',
      'orderId',
      'requestNumber',
      'provider',
    ]) {
      if (key in record) picked[key] = summarizeValue(record[key], depth + 1);
    }
    return {
      type: 'object',
      keys: keys.slice(0, 12),
      ...(Object.keys(picked).length > 0 ? { fields: picked } : {}),
    };
  }

  return String(value);
}

/** Map positional arguments to their source parameter names when possible. */
export function summarizeArgs(
  args: unknown[],
  names: string[] = [],
): LogMeta {
  const result: LogMeta = {};
  args.slice(0, 12).forEach((arg, index) => {
    const name = names[index] || `arg${index}`;
    result[name] = summarizeValue(arg);
  });
  if (args.length > 12) {
    result._truncatedArgs = args.length - 12;
  }
  return result;
}
