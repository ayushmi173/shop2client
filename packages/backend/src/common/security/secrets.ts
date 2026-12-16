import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { ENV } from '../../config';

/**
 * Single source of truth for resolving the app secret from the environment.
 *
 * Precedence: a dedicated encryption key wins, then JWT_SECRET_KEY. Both
 * password encryption (AuthService) and OTP hashing (OtpService) resolve
 * through here so the fallback order can never drift between call sites.
 */
const SECRET_ENV_KEYS = [
  ENV.PASSWORD_ENCRYPTION_KEY,
  ENV.JWT_SECRET_KEY,
] as const;

export function resolveAppSecret(
  config: Pick<ConfigService, 'get'>,
): string | undefined {
  for (const key of SECRET_ENV_KEYS) {
    const value = config.get<string>(key);
    if (value) return value;
  }
  return undefined;
}

/**
 * SHA-256 of the resolved secret, as a 32-byte key (e.g. for AES-256-GCM).
 * In production a missing secret is fatal; outside production a fixed dev
 * fallback keeps local setups running.
 */
export function getAppSecretKey(
  config: Pick<ConfigService, 'get'>,
  devFallback: string,
): Buffer {
  const raw = resolveAppSecret(config);
  if (!raw) {
    if (config.get<string>(ENV.NODE_ENV) === 'production') {
      throw new Error(
        'PASSWORD_ENCRYPTION_KEY or JWT_SECRET_KEY must be set in production',
      );
    }
    return createHash('sha256').update(devFallback).digest();
  }
  return createHash('sha256').update(raw).digest();
}
