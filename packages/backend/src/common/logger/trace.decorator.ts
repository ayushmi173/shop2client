import { getLoggingConfig } from './log.config';
import { logCore } from './log-core';
import {
  createTraceFrame,
  logTraceEnd,
  logTraceError,
  logTraceStart,
  runWithTraceFrame,
  summarizeArgs,
  wasErrorLoggedByTrace,
} from './trace-context';

export interface TraceOptions {
  /** Short, plain description of what the method does. */
  description?: string;
  /**
   * Log redacted arguments at debug level. Defaults to `LOG_TRACE_ARGS`
   * (enabled outside production).
   */
  logArgs?: boolean;
  /**
   * Log a compact result summary at debug level. Defaults to
   * `LOG_TRACE_RESULTS` (enabled outside production).
   */
  logResult?: boolean;
}

const WRAPPED = Symbol.for('mistripe.trace.wrapped');

function classNameOf(target: object): string {
  const ctorName = (target as { constructor?: { name?: string } }).constructor
    ?.name;
  if (ctorName && ctorName !== 'Function' && ctorName !== 'Object') {
    return ctorName;
  }
  // Static methods receive the constructor itself, whose `name` is the class.
  const staticName = (target as { name?: string }).name;
  return staticName || 'Service';
}

/**
 * Extract parameter names from the compiled method so trace arguments read as
 * `userId`, `planId` instead of `arg0`, `arg1`. Falls back to positional names
 * for destructured or generated signatures.
 */
function extractParamNames(fn: (...args: unknown[]) => unknown): string[] {
  try {
    const source = fn.toString();
    const match =
      /^(?:async\s+)?(?:\w[\w$]*\s*)?\(([^)]*)\)/.exec(source) ??
      /^\s*(?:async\s*)?\(?([^)=]*)\)?\s*=>/.exec(source);
    const raw = (match?.[1] ?? '').trim();
    if (!raw) return [];

    return raw.split(',').map((part, index) => {
      const withoutDefault = part.split('=')[0].trim();
      const withoutRest = withoutDefault.replace(/^\.\.\./, '').trim();
      const name = withoutRest.split(':')[0].trim();
      return /^[A-Za-z_$][\w$]*$/.test(name) ? name : `arg${index}`;
    });
  } catch {
    return [];
  }
}

/**
 * Logs method start, completion, duration, redacted arguments, a compact
 * result summary and full failure context. Nested calls form a tree and share
 * the request/correlation id:
 *
 *   ▶ WorkersService.searchWorkers() — Searching workers
 *     Step 1: Parse filters
 *     Step 2: Query workers
 *   ✔ WorkersService.searchWorkers() 43ms
 *
 * A failure records the exact class/method, the last successful checkpoint and
 * the original stack. 4xx errors are a single warning; 5xx keeps the stack.
 * The global exception filter does not log the same error again.
 *
 * Existing `@Trace('description')` calls keep working.
 */
export function Trace(
  descriptionOrOptions?: string | TraceOptions,
): MethodDecorator {
  return (target, propertyKey, descriptor: PropertyDescriptor) => {
    const original = descriptor.value;
    if (typeof original !== 'function') return descriptor;
    if ((original as unknown as Record<symbol, unknown>)[WRAPPED]) {
      return descriptor;
    }

    const options: TraceOptions =
      typeof descriptionOrOptions === 'string'
        ? { description: descriptionOrOptions }
        : descriptionOrOptions ?? {};

    const className = classNameOf(target);
    const methodName = String(propertyKey);
    const paramNames = extractParamNames(original);

    const wrapped = function (this: unknown, ...args: unknown[]) {
      const frame = createTraceFrame({
        className,
        methodName,
        description: options.description?.trim() || undefined,
      });

      const config = getLoggingConfig();
      const shouldLogArgs = options.logArgs ?? config.logTraceArgs;
      const shouldLogResult = options.logResult ?? config.logTraceResults;
      const debugEnabled = logCore.isEnabled('debug');

      if (debugEnabled) {
        logTraceStart(
          frame,
          shouldLogArgs ? summarizeArgs(args, paramNames) : undefined,
        );
      }

      const finishSuccess = (value: unknown) => {
        if (debugEnabled) {
          logTraceEnd(
            frame,
            Date.now() - frame.startedAt,
            shouldLogResult ? value : undefined,
          );
        }
        return value;
      };

      const finishError = (error: unknown): never => {
        // A nested decorated method already reported this error with the most
        // specific frame; don't print the same stack again from the caller.
        if (!wasErrorLoggedByTrace(error)) {
          logTraceError(frame, error, Date.now() - frame.startedAt);
        }
        throw error;
      };

      return runWithTraceFrame(frame, () => {
        try {
          const result = original.apply(this, args);
          if (
            result &&
            (typeof result === 'object' || typeof result === 'function') &&
            typeof (result as { then?: unknown }).then === 'function'
          ) {
            return Promise.resolve(result).then(finishSuccess, finishError);
          }
          return finishSuccess(result);
        } catch (error) {
          return finishError(error);
        }
      });
    };

    try {
      Object.defineProperty(wrapped, 'name', {
        value: original.name,
        configurable: true,
      });
    } catch {
      // Function names are cosmetic; tracing still works without it.
    }
    (wrapped as unknown as Record<symbol, unknown>)[WRAPPED] = true;

    descriptor.value = wrapped;
    return descriptor;
  };
}
