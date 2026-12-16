import { ConfigService } from '@nestjs/config';
import { ENV } from '../config';

export interface RedisTarget {
  /** Set when resolved from REDIS_URL / BULLMQ_REDIS_URL. */
  url?: string;
  host: string;
  port: number;
  username?: string;
  password?: string;
  db: number;
  tls: boolean;
}

function nonEmpty(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

function parseBooleanFlag(value: unknown): boolean | undefined {
  const raw = nonEmpty(value)?.toLowerCase();
  if (!raw) return undefined;
  if (['true', '1', 'yes', 'on'].includes(raw)) return true;
  if (['false', '0', 'no', 'off'].includes(raw)) return false;
  return undefined;
}

function parseNumber(value: unknown, fallback: number, allowZero: boolean): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value > 0 || (allowZero && value === 0) ? value : fallback;
  }
  const raw = nonEmpty(value);
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  if (parsed > 0 || (allowZero && parsed === 0)) return parsed;
  return fallback;
}

function parseUrlTarget(raw: string, envVar: string): RedisTarget {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`${envVar} is not a valid URL`);
  }
  if (parsed.protocol !== 'redis:' && parsed.protocol !== 'rediss:') {
    throw new Error(`${envVar} must use the redis:// or rediss:// protocol`);
  }
  const dbPath = parsed.pathname.replace(/^\//, '');
  const db = dbPath === '' ? 0 : Number(dbPath);
  return {
    url: raw,
    host: parsed.hostname || 'localhost',
    port: Number(parsed.port) || 6379,
    ...(parsed.username
      ? { username: decodeURIComponent(parsed.username) }
      : {}),
    ...(parsed.password
      ? { password: decodeURIComponent(parsed.password) }
      : {}),
    db: Number.isFinite(db) ? db : 0,
    tls: parsed.protocol === 'rediss:',
  };
}

/**
 * Single source of truth for how Redis connection settings are resolved.
 *
 * - `BULLMQ_REDIS_URL` / `REDIS_URL` win when set; the URL scheme (`rediss://`)
 *   decides TLS and the path decides the db index.
 * - Otherwise host/port/password/db come from the `BULLMQ_REDIS_*` (for the
 *   BullMQ namespace) or `REDIS_*` variables, with `REDIS_TLS` enabling TLS
 *   (`BULLMQ_REDIS_TLS` overrides it for BullMQ).
 * - Localhost defaults keep development working with no Redis config at all.
 */
export function resolveRedisTarget(
  config: Pick<ConfigService, 'get'>,
  namespace: 'app' | 'bullmq' = 'app',
): RedisTarget {
  const isBull = namespace === 'bullmq';

  const dedicatedUrl = isBull
    ? nonEmpty(config.get<string>(ENV.BULLMQ_REDIS_URL))
    : undefined;
  const sharedUrl = nonEmpty(config.get<string>(ENV.REDIS_URL));
  const url = dedicatedUrl || sharedUrl;
  if (url) {
    return parseUrlTarget(url, dedicatedUrl ? ENV.BULLMQ_REDIS_URL : ENV.REDIS_URL);
  }

  const host =
    (isBull ? nonEmpty(config.get<string>(ENV.BULLMQ_REDIS_HOST)) : undefined) ||
    nonEmpty(config.get<string>(ENV.REDIS_HOST)) ||
    'localhost';
  const port = parseNumber(
    (isBull ? config.get(ENV.BULLMQ_REDIS_PORT) : undefined) ??
      config.get(ENV.REDIS_PORT),
    6379,
    false,
  );
  const password =
    (isBull
      ? nonEmpty(config.get<string>(ENV.BULLMQ_REDIS_PASSWORD))
      : undefined) ||
    nonEmpty(config.get<string>(ENV.REDIS_PASSWORD)) ||
    undefined;
  const db = parseNumber(config.get(ENV.REDIS_DB), 0, true);

  const bullTls = isBull
    ? parseBooleanFlag(config.get(ENV.BULLMQ_REDIS_TLS))
    : undefined;
  const tls = bullTls ?? parseBooleanFlag(config.get(ENV.REDIS_TLS)) ?? false;

  return {
    host,
    port,
    ...(password ? { password } : {}),
    db,
    tls,
  };
}
