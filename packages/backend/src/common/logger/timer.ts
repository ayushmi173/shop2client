/**
 * Small timing helper for expensive operations and external calls.
 *
 * Usage:
 *   const timer = startTimer();
 *   const data = await fetch(...);
 *   logger.info('Fetched profile', { durationMs: timer.elapsed(), status });
 */
export interface Timer {
  elapsed(): number;
}

export function startTimer(): Timer {
  const startedAt = process.hrtime.bigint();
  return {
    elapsed(): number {
      return Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    },
  };
}

/** Rounds a duration for log output so records stay compact. */
export function roundMs(value: number): number {
  return Math.round(value * 100) / 100;
}
