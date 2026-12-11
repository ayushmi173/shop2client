import { AsyncLocalStorage } from 'async_hooks';

/**
 * Data that follows one API call through the whole request.
 * Every log line reads this store, so a line always shows which request,
 * which user and which nested call it belongs to.
 */
export interface RequestContext {
  /** Correlation id, also sent back in the `X-Request-Id` header. */
  requestId: string;
  /** HTTP method of the incoming call. */
  method: string;
  /** Path of the incoming call, without the query string. */
  path: string;
  /** Set by the JWT strategy once the token is checked. */
  userId?: string;
  /** Role of the signed-in user. */
  role?: string;
  /** Current nesting level, used to indent service call logs. */
  depth: number;
}

const storage = new AsyncLocalStorage<RequestContext>();

/** Runs `callback` so that every nested call sees the same request context. */
export function runWithRequestContext<T>(
  context: RequestContext,
  callback: () => T,
): T {
  return storage.run(context, callback);
}

/** Returns the context of the current request, or undefined for background jobs. */
export function getRequestContext(): RequestContext | undefined {
  return storage.getStore();
}

/** Adds the signed-in user to the current request context. */
export function setRequestUser(userId?: string, role?: string): void {
  const context = storage.getStore();
  if (!context) return;
  context.userId = userId;
  context.role = role;
}
