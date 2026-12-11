import {
  calculateLeaderboardQualityScore,
  getLeaderboardPeriodBounds,
} from './leaderboard.utils';

describe('leaderboard utilities', () => {
  it('starts weeks on Monday in India time, including year boundaries', () => {
    const bounds = getLeaderboardPeriodBounds(
      'week',
      new Date('2027-01-03T12:00:00.000Z'),
    );
    expect(bounds.start.toISOString()).toBe('2026-12-27T18:30:00.000Z');
  });

  it('starts month and year boards at India-local midnight', () => {
    const now = new Date('2026-12-09T12:00:00.000Z');
    expect(getLeaderboardPeriodBounds('month', now).start.toISOString()).toBe(
      '2026-11-30T18:30:00.000Z',
    );
    expect(getLeaderboardPeriodBounds('year', now).start.toISOString()).toBe(
      '2025-12-31T18:30:00.000Z',
    );
  });

  it('adjusts low review counts toward a neutral prior', () => {
    expect(calculateLeaderboardQualityScore(5, 2)).toBeLessThan(
      calculateLeaderboardQualityScore(4.8, 40),
    );
  });
});
