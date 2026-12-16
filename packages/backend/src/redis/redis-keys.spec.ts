import { RedisKeys, hashKeyParts } from './redis-keys';

/** Namespaces every key is allowed to start with. */
const NAMESPACES = [
  'user',
  'professions',
  'worker',
  'workers',
  'reviews',
  'favorites',
  'subscription',
  'ai',
  'oauth',
  'otp',
  'sms',
  'whatsapp',
  'lock',
];

/** Convert a Redis glob pattern into an anchored regular expression. */
function globToRegExp(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped.replace(/\*/g, '.*')}$`);
}

/**
 * Every generator with a sample argument and the invalidation pattern that is
 * expected to cover it. `null` means the key is a singleton that is deleted by
 * name, not by pattern.
 */
const generatedKeys: Array<[key: string, pattern: string | null]> = [
  [RedisKeys.user('user_1'), RedisKeys.userPattern],

  [RedisKeys.professionsAll, RedisKeys.professionsPattern],
  [RedisKeys.professionsPopular(6), RedisKeys.professionsPattern],
  [RedisKeys.professionBySlug(' Plumber '), RedisKeys.professionsPattern],

  [RedisKeys.workerDetail('worker_1'), RedisKeys.workerPattern],
  [RedisKeys.workersGeo, null],
  [
    RedisKeys.workerSearch({ city: 'Pune', profession: 'plumber' }),
    RedisKeys.workersSearchPattern,
  ],
  [
    RedisKeys.workersLeaderboard('week', 'plumber', 'Pune'),
    RedisKeys.workersLeaderboardPattern,
  ],
  [RedisKeys.workerViewsTotal('worker_1'), null],
  [RedisKeys.workerViewsDay('worker_1', '2026-01-01'), null],

  [
    RedisKeys.reviewsWorker('worker_1', 1, 20, 'recent', 4),
    RedisKeys.reviewsWorkerPattern,
  ],
  [RedisKeys.reviewsFeatured(6), RedisKeys.reviewsFeaturedPattern],
  [RedisKeys.reviewsDigest('worker_1'), RedisKeys.reviewsDigestPattern],

  [
    RedisKeys.favoritesUser('user_1', 1, 20),
    RedisKeys.favoritesUserPattern('user_1'),
  ],

  [RedisKeys.subscriptionPlans, null],

  [RedisKeys.aiIntake([{ message: 'tap leaks' }]), null],

  [RedisKeys.oauthState('state_1'), RedisKeys.oauthStatePattern],
  [RedisKeys.oauthExchange('code_1'), RedisKeys.oauthExchangePattern],

  [RedisKeys.otpRateLimit('+919999999999'), null],
  [RedisKeys.smsRateLimit('+919999999999'), null],
  [RedisKeys.whatsappRateLimit('+919999999999'), null],

  [RedisKeys.recurringRunLock, null],
];

describe('RedisKeys', () => {
  it('keeps every generated key inside a known namespace', () => {
    for (const [key] of generatedKeys) {
      const namespace = key.split(':')[0];
      expect(NAMESPACES).toContain(namespace);
    }
  });

  it('generates lowercase keys without whitespace', () => {
    for (const [key] of generatedKeys) {
      expect(key).toBe(key.toLowerCase());
      expect(key).not.toMatch(/\s/);
    }
  });

  it('covers every generated key with its invalidation pattern', () => {
    for (const [key, pattern] of generatedKeys) {
      if (!pattern) continue;
      expect(globToRegExp(pattern).test(key)).toBe(true);
    }
  });

  it('only declares real glob patterns', () => {
    const patterns = [
      RedisKeys.userPattern,
      RedisKeys.professionsPattern,
      RedisKeys.workerPattern,
      RedisKeys.workersSearchPattern,
      RedisKeys.workersLeaderboardPattern,
      RedisKeys.reviewsWorkerPattern,
      RedisKeys.reviewsFeaturedPattern,
      RedisKeys.reviewsDigestPattern,
      RedisKeys.oauthStatePattern,
      RedisKeys.oauthExchangePattern,
    ];

    for (const pattern of patterns) {
      expect(pattern.endsWith('*')).toBe(true);
      expect(pattern).toBe(pattern.toLowerCase());
      expect(pattern).not.toMatch(/\s/);
    }
  });

  it('scopes the favorites pattern to a single user', () => {
    const pattern = RedisKeys.favoritesUserPattern('user_1');
    expect(
      globToRegExp(pattern).test(RedisKeys.favoritesUser('user_1', 1, 20)),
    ).toBe(true);
    expect(
      globToRegExp(pattern).test(RedisKeys.favoritesUser('user_2', 1, 20)),
    ).toBe(false);
  });

  it('normalizes profession slugs for stable cache hits', () => {
    expect(RedisKeys.professionBySlug('  Plumber ')).toBe(
      RedisKeys.professionBySlug('PLUMBER'),
    );
  });
});

describe('hashKeyParts', () => {
  it('is deterministic and fixed-width', () => {
    const parts = [{ city: 'Pune' }, 1];
    expect(hashKeyParts(parts)).toBe(hashKeyParts(parts));
    expect(hashKeyParts(parts)).toMatch(/^[a-f0-9]{32}$/);
  });

  it('changes when any part changes', () => {
    expect(hashKeyParts([{ city: 'Pune' }])).not.toBe(
      hashKeyParts([{ city: 'Mumbai' }]),
    );
  });
});
