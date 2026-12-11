import { ConfigService } from '@nestjs/config';
import type { ConnectionOptions } from 'bullmq';

/**
 * Builds BullMQ Redis connection options, preferring BULLMQ_REDIS_URL / REDIS_URL
 * (with TLS for rediss://) and falling back to host/port/password env vars.
 */
export function getBullRedisConnection(
  config: ConfigService,
): ConnectionOptions {
  const redisUrl =
    config.get<string>('BULLMQ_REDIS_URL') || config.get<string>('REDIS_URL');
  if (redisUrl) {
    const parsed = new URL(redisUrl);
    return {
      host: parsed.hostname,
      port: Number(parsed.port) || 6379,
      ...(parsed.username
        ? { username: decodeURIComponent(parsed.username) }
        : {}),
      ...(parsed.password
        ? { password: decodeURIComponent(parsed.password) }
        : {}),
      ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
    };
  }

  const host =
    config.get<string>('BULLMQ_REDIS_HOST') ||
    config.get<string>('REDIS_HOST', 'localhost');
  const port = Number(
    config.get('BULLMQ_REDIS_PORT') ?? config.get('REDIS_PORT', 6379),
  );
  const password =
    config.get<string>('BULLMQ_REDIS_PASSWORD') ||
    config.get<string>('REDIS_PASSWORD');

  return {
    host,
    port,
    ...(password ? { password } : {}),
  };
}
