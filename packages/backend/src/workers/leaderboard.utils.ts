export type LeaderboardPeriod = 'week' | 'month' | 'year';

export const LEADERBOARD_MIN_COMPLETED_JOBS = 3;
export const LEADERBOARD_MIN_REVIEWS = 2;

export function getLeaderboardPeriodBounds(
  period: LeaderboardPeriod,
  now = new Date(),
) {
  const istNow = new Date(now.getTime() + 330 * 60_000);
  const year = istNow.getUTCFullYear();
  const month = istNow.getUTCMonth();
  const day = istNow.getUTCDate();
  const daysSinceMonday = (istNow.getUTCDay() + 6) % 7;
  const startLocal =
    period === 'week'
      ? new Date(Date.UTC(year, month, day - daysSinceMonday))
      : new Date(Date.UTC(year, period === 'year' ? 0 : month, 1));
  const start = new Date(startLocal.getTime() - 330 * 60_000);
  const endExclusive = new Date(Date.UTC(year, month, day + 1) - 330 * 60_000);
  return {
    start,
    endExclusive,
    end: new Date(endExclusive.getTime() - 1),
  };
}

/**
 * Bayesian adjustment: five prior reviews at 4.2 stars stop tiny samples
 * from immediately outranking workers with a consistent track record.
 */
export function calculateLeaderboardQualityScore(
  averageRating: number,
  reviewCount: number,
) {
  const adjusted = (reviewCount * averageRating + 5 * 4.2) / (reviewCount + 5);
  return Number(adjusted.toFixed(2));
}
