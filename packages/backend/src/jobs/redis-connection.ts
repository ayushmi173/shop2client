import { ConfigService } from '@nestjs/config';
import type { ConnectionOptions } from 'bullmq';
import { resolveRedisTarget } from '../redis/redis-target';

/**
 * Builds BullMQ Redis connection options from BULLMQ_REDIS_URL / REDIS_URL
 * (TLS inferred from rediss://) or the host/port/password fallback (TLS via
 * BULLMQ_REDIS_TLS / REDIS_TLS).
 */
export function getBullRedisConnection(
  config: ConfigService,
): ConnectionOptions {
  const target = resolveRedisTarget(config, 'bullmq');
  return {
    host: target.host,
    port: target.port,
    ...(target.username ? { username: target.username } : {}),
    ...(target.password ? { password: target.password } : {}),
    ...(target.db ? { db: target.db } : {}),
    ...(target.tls ? { tls: {} } : {}),
  };
}
