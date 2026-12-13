import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';

/**
 * Data that follows one API call (or background job) through the whole
 * execution. Every log line reads this store, so a line always shows which
 * request/job, which user and which nested call it belongs to.
 */
export interface RequestContext {
  /** Unique id for this request, also sent back in `X-Request-Id`. */
  requestId: string;
  /**
   * Groups related work across services and async hops. Taken from the
   * client's `X-Correlation-Id` when present, otherwise it mirrors requestId.
   */
  correlationId: string;
  /** HTTP method of the incoming call (`JOB` for background work). */
  method: string;
  /** Path of the incoming call, without the query string. */
  path: string;
  /** Set by the JWT strategy once the token is checked. */
  userId?: string;
  /** Role of the signed-in user. */
  role?: string;
  /** Timestamp used to compute the total request duration. */
  startedAt?: number;
  /** BullMQ job id, when the current execution is a background job. */
  jobId?: string;
  /** BullMQ job name, when the current execution is a background job. */
  jobName?: string;
  /** 1-based attempt number for retried background jobs. */
  attempt?: number;
  /** Current nesting level, used to indent service call logs. */
  depth: number;
}

const storage = new AsyncLocalStorage<RequestContext>();

/** Runs `callback` so that every nested call sees the same context. */
export function runWithRequestContext<T>(
  context: RequestContext,
  callback: () => T,
): T {
  return storage.run(context, callback);
}

/** Returns the context of the current request/job, or undefined for startup. */
export function getRequestContext(): RequestContext | undefined {
  return storage.getStore();
}

/** Adds the signed-in user to the current request context. */
export function setRequestUser(userId?: string, role?: string): void {
  const context = storage.getStore();
  if (!context) return;
  context.userId = userId;
  if (role) context.role = role;
}

/** Correlation id for the current request/job, or a fresh id when outside one. */
export function getCorrelationId(): string {
  return getRequestContext()?.correlationId ?? randomUUID();
}

/** Request id for the current request/job, or a fresh id when outside one. */
export function getRequestId(): string {
  return getRequestContext()?.requestId ?? randomUUID();
}

/**
 * Creates a context for background work. Queue processors call this so that
 * logs, Prisma queries and outbound calls share one correlation id with the
 * HTTP request that enqueued the job.
 */
export function createBackgroundContext(options: {
  jobId?: string;
  jobName?: string;
  attempt?: number;
  correlationId?: string;
}): RequestContext {
  const correlationId = options.correlationId?.trim() || randomUUID();
  const jobLabel = options.jobName ?? 'job';
  return {
    requestId: options.jobId ? `job-${options.jobId}` : randomUUID(),
    correlationId,
    method: 'JOB',
    path: jobLabel,
    startedAt: Date.now(),
    jobId: options.jobId,
    jobName: options.jobName,
    attempt: options.attempt,
    depth: 0,
  };
}

/** Runs `callback` inside a fresh background context. */
export function runWithBackgroundContext<T>(
  options: {
    jobId?: string;
    jobName?: string;
    attempt?: number;
    correlationId?: string;
  },
  callback: () => T,
): T {
  return runWithRequestContext(createBackgroundContext(options), callback);
}
