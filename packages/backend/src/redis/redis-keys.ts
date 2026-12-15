import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { CacheService } from './cache.service';

/** Short hash for keys built from objects or lists. */
export function hashKeyParts(parts: unknown[]): string {
  return createHash('sha256')
    .update(JSON.stringify(parts))
    .digest('hex')
    .slice(0, 32);
}

/**
 * Every Redis key and key pattern used by the app.
 * Add new keys here so keys never drift between writes and invalidations.
 */
export const RedisKeys = {
  // Users
  user: (userId: string) => `user:${userId}`,
  userPattern: 'user:*',

  // Professions
  professionsAll: 'professions:all',
  professionsPopular: (limit: number) => `professions:popular:${limit}`,
  professionBySlug: (slug: string) =>
    `professions:slug:${slug.trim().toLowerCase()}`,
  professionsPattern: 'professions:*',

  // Workers
  workerDetail: (workerId: string) => `worker:detail:${workerId}`,
  workerPattern: 'worker:*',
  workersGeo: 'workers:geo',
  workerSearch: (dto: unknown) => `workers:search:${hashKeyParts([dto])}`,
  workersSearchPattern: 'workers:search:*',
  workersLeaderboard: (
    period: string,
    professionSlug?: string,
    city?: string,
  ) =>
    `workers:leaderboard:${hashKeyParts([
      period,
      professionSlug?.trim().toLowerCase() ?? '',
      city?.trim().toLowerCase() ?? '',
    ])}`,
  workersLeaderboardPattern: 'workers:leaderboard:*',
  workerViewsTotal: (workerId: string) => `worker:views:total:${workerId}`,
  workerViewsDay: (workerId: string, day: string) =>
    `worker:views:day:${workerId}:${day}`,

  // Reviews
  reviewsWorker: (
    workerId: string,
    page: number,
    limit: number,
    sort: string,
    rating: number | null,
  ) =>
    `reviews:worker:${workerId}:${hashKeyParts([page, limit, sort, rating])}`,
  reviewsWorkerPattern: 'reviews:worker:*',
  reviewsFeatured: (limit: number) => `reviews:featured:${limit}`,
  reviewsFeaturedPattern: 'reviews:featured:*',
  reviewsDigest: (workerId: string) => `reviews:digest:${workerId}`,
  reviewsDigestPattern: 'reviews:digest:*',

  // Favorites
  favoritesUser: (userId: string, page: number, limit: number) =>
    `favorites:user:${userId}:${hashKeyParts([page, limit])}`,
  favoritesUserPattern: (userId: string) => `favorites:user:${userId}:*`,

  // Subscriptions
  subscriptionPlans: 'subscription:plans',

  // AI
  aiIntake: (parts: unknown[]) => `ai:intake:v1:${hashKeyParts([parts])}`,

  // OAuth (short-lived, single-use)
  oauthState: (state: string) => `oauth:state:${state}`,
  oauthStatePattern: 'oauth:state:*',
  oauthExchange: (code: string) => `oauth:exchange:${code}`,
  oauthExchangePattern: 'oauth:exchange:*',

  // Rate limits
  otpRateLimit: (phone: string) => `otp:ratelimit:${phone}`,
  smsRateLimit: (phone: string) => `sms:ratelimit:${phone}`,
  whatsappRateLimit: (phone: string) => `whatsapp:ratelimit:${phone}`,

  // Locks
  recurringRunLock: 'lock:recurring:run',
} as const;

/**
 * Typed getters, setters and invalidation helpers for cached data.
 * Services should use these methods instead of building cache keys directly.
 */
@Injectable()
export class CacheStore {
  constructor(private readonly cache: CacheService) {}

  // Users
  getUser<T>(userId: string): Promise<T | null> {
    return this.cache.get<T>(RedisKeys.user(userId));
  }

  setUser<T>(userId: string, value: T, ttlSeconds = 300): Promise<void> {
    return this.cache.set(RedisKeys.user(userId), value, ttlSeconds);
  }

  invalidateUser(userId: string): Promise<void> {
    return this.cache.del(RedisKeys.user(userId));
  }

  // Professions
  rememberProfessions<T>(
    ttlSeconds: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    return this.cache.getOrSet(RedisKeys.professionsAll, ttlSeconds, loader);
  }

  rememberPopularProfessions<T>(
    limit: number,
    ttlSeconds: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    return this.cache.getOrSet(
      RedisKeys.professionsPopular(limit),
      ttlSeconds,
      loader,
    );
  }

  rememberProfessionBySlug<T>(
    slug: string,
    ttlSeconds: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    return this.cache.getOrSet(
      RedisKeys.professionBySlug(slug),
      ttlSeconds,
      loader,
    );
  }

  invalidateProfessions(): Promise<number> {
    return this.cache.invalidate(RedisKeys.professionsPattern);
  }

  // Workers
  getWorkerDetail<T>(workerId: string): Promise<T | null> {
    return this.cache.get<T>(RedisKeys.workerDetail(workerId));
  }

  setWorkerDetail<T>(
    workerId: string,
    value: T,
    ttlSeconds = 600,
  ): Promise<void> {
    return this.cache.set(RedisKeys.workerDetail(workerId), value, ttlSeconds);
  }

  getWorkerSearch<T>(dto: unknown): Promise<T | null> {
    return this.cache.get<T>(RedisKeys.workerSearch(dto));
  }

  setWorkerSearch<T>(dto: unknown, value: T, ttlSeconds = 300): Promise<void> {
    return this.cache.set(RedisKeys.workerSearch(dto), value, ttlSeconds);
  }

  rememberLeaderboard<T>(
    period: string,
    professionSlug: string | undefined,
    city: string | undefined,
    ttlSeconds: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    return this.cache.getOrSet(
      RedisKeys.workersLeaderboard(period, professionSlug, city),
      ttlSeconds,
      loader,
    );
  }

  async invalidateWorkerDetail(workerId: string): Promise<void> {
    await this.cache.del(RedisKeys.workerDetail(workerId));
  }

  async invalidateWorkers(): Promise<void> {
    await Promise.all([
      this.cache.invalidate(RedisKeys.workersSearchPattern),
      this.cache.invalidate(RedisKeys.workersLeaderboardPattern),
    ]);
  }

  async invalidateWorkerCaches(
    workerId: string,
    userId: string,
  ): Promise<void> {
    await Promise.all([
      this.cache.del(RedisKeys.workerDetail(workerId)),
      this.cache.del(RedisKeys.user(userId)),
      this.invalidateWorkers(),
    ]);
  }

  // Reviews
  rememberWorkerReviews<T>(
    workerId: string,
    query: {
      page: number;
      limit: number;
      sort: string;
      rating: number | null;
    },
    ttlSeconds: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    return this.cache.getOrSet(
      RedisKeys.reviewsWorker(
        workerId,
        query.page,
        query.limit,
        query.sort,
        query.rating,
      ),
      ttlSeconds,
      loader,
    );
  }

  rememberFeaturedReviews<T>(
    limit: number,
    ttlSeconds: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    return this.cache.getOrSet(
      RedisKeys.reviewsFeatured(limit),
      ttlSeconds,
      loader,
    );
  }

  rememberReviewDigest<T>(
    workerId: string,
    ttlSeconds: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    return this.cache.getOrSet(
      RedisKeys.reviewsDigest(workerId),
      ttlSeconds,
      loader,
    );
  }

  async invalidateReviews(): Promise<void> {
    await Promise.all([
      this.cache.invalidate(RedisKeys.reviewsWorkerPattern),
      this.cache.invalidate(RedisKeys.reviewsFeaturedPattern),
      this.cache.invalidate(RedisKeys.reviewsDigestPattern),
      this.cache.invalidate(RedisKeys.workerPattern),
      this.invalidateWorkers(),
    ]);
  }

  // Favorites
  rememberFavorites<T>(
    userId: string,
    page: number,
    limit: number,
    ttlSeconds: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    return this.cache.getOrSet(
      RedisKeys.favoritesUser(userId, page, limit),
      ttlSeconds,
      loader,
    );
  }

  invalidateFavorites(userId: string): Promise<number> {
    return this.cache.invalidate(RedisKeys.favoritesUserPattern(userId));
  }

  // Subscriptions
  rememberPlans<T>(ttlSeconds: number, loader: () => Promise<T>): Promise<T> {
    return this.cache.getOrSet(RedisKeys.subscriptionPlans, ttlSeconds, loader);
  }

  invalidatePlans(): Promise<void> {
    return this.cache.del(RedisKeys.subscriptionPlans);
  }

  // AI
  getAiIntake<T>(parts: unknown[]): Promise<T | null> {
    return this.cache.get<T>(RedisKeys.aiIntake(parts));
  }

  setAiIntake<T>(
    parts: unknown[],
    value: T,
    ttlSeconds: number,
  ): Promise<void> {
    return this.cache.set(RedisKeys.aiIntake(parts), value, ttlSeconds);
  }
}
