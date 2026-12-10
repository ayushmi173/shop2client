import { Redis } from '@upstash/redis';

/**
 * Upstash Redis REST client configured from UPSTASH_REDIS_REST_URL and
 * UPSTASH_REDIS_REST_TOKEN environment variables.
 */
export const redis = Redis.fromEnv();
