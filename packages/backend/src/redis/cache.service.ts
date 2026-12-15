import { Injectable } from '@nestjs/common';
import { RedisService } from './redis.service';
import { createLogger } from '../common/logger/app-logger';

/**
 * Shared JSON cache in front of Redis.
 *
 * Read and write errors are logged and ignored so a Redis outage never breaks
 * a request. Use this service for cached reads and invalidations instead of
 * calling RedisService directly. Keep RedisService for rate limits, geo,
 * pub/sub and short-lived security records such as OAuth state.
 */
@Injectable()
export class CacheService {
  private readonly logger = createLogger(CacheService.name);

  constructor(private readonly redis: RedisService) {}

  async get<T>(key: string): Promise<T | null> {
    try {
      return await this.redis.getJson<T>(key);
    } catch (error) {
      this.warn('read', key, error);
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    try {
      await this.redis.setJson(key, value, ttlSeconds);
    } catch (error) {
      this.warn('write', key, error);
    }
  }

  /** Return the cached value, or run the loader and cache its result. */
  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null && cached !== undefined) {
      return cached;
    }

    const value = await loader();
    if (value !== null && value !== undefined) {
      await this.set(key, value, ttlSeconds);
    }
    return value;
  }

  async del(...keys: string[]): Promise<void> {
    for (const key of keys) {
      try {
        await this.redis.del(key);
      } catch (error) {
        this.warn('delete', key, error);
      }
    }
  }

  /** Delete every key that matches a Redis glob pattern. */
  async invalidate(pattern: string): Promise<number> {
    try {
      return await this.redis.invalidatePattern(pattern);
    } catch (error) {
      this.warn('invalidate', pattern, error);
      return 0;
    }
  }

  private warn(action: string, key: string, error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    this.logger.warn(`Cache ${action} failed for ${key}: ${message}`);
  }
}
