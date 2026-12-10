import { getRequestContext } from '../context/request-context';
import { createLogger } from './app-logger';

/**
 * Logs when a service method starts and when it finishes, with the duration.
 * Nested calls are indented, so the log reads like a call tree:
 *
 *   ▶ WorkersService.searchWorkers()
 *     ▶ WorkersService.buildWhere()
 *     ✔ WorkersService.buildWhere() 1ms
 *   ✔ WorkersService.searchWorkers() 43ms
 *
 * Arguments and results are never logged, so no personal data is written.
 */
export function Trace(): MethodDecorator {
  return (target, propertyKey, descriptor: PropertyDescriptor) => {
    const original = descriptor.value;
    if (typeof original !== 'function') return descriptor;

    const className = target.constructor?.name ?? 'Service';
    const methodName = `${className}.${String(propertyKey)}`;
    const logger = createLogger(className);

    descriptor.value = function (...args: unknown[]) {
      const context = getRequestContext();
      const depth = context?.depth ?? 0;
      if (context) context.depth = depth + 1;
      const indent = '  '.repeat(depth);
      const startedAt = Date.now();

      logger.log(`${indent}▶ ${methodName}()`);

      const finish = (ok: boolean, detail?: string) => {
        if (context) context.depth = Math.max(0, context.depth - 1);
        const duration = Date.now() - startedAt;
        const suffix = detail ? ` ${detail}` : '';
        if (ok) {
          logger.log(`${indent}✔ ${methodName}() ${duration}ms${suffix}`);
        } else {
          logger.error(`${indent}✖ ${methodName}() ${duration}ms${suffix}`);
        }
      };

      const fail = (error: unknown): never => {
        finish(false, `failed: ${error instanceof Error ? error.message : String(error)}`);
        throw error;
      };

      try {
        const result = original.apply(this, args);
        if (result && typeof result.then === 'function') {
          return result.then(
            (value: unknown) => {
              finish(true);
              return value;
            },
            fail,
          );
        }
        finish(true);
        return result;
      } catch (error) {
        return fail(error);
      }
    };

    return descriptor;
  };
}
