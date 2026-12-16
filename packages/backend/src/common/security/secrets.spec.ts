import { createHash } from 'crypto';
import { getAppSecretKey, resolveAppSecret } from './secrets';

const configWith = (values: Record<string, string>) =>
  ({ get: (key: string) => values[key] } as any);

describe('resolveAppSecret', () => {
  it('prefers the dedicated encryption key over the JWT secret', () => {
    const config = configWith({
      PASSWORD_ENCRYPTION_KEY: 'enc-key',
      JWT_SECRET_KEY: 'jwt-key',
    });
    expect(resolveAppSecret(config)).toBe('enc-key');
  });

  it('falls back to JWT_SECRET_KEY', () => {
    expect(resolveAppSecret(configWith({ JWT_SECRET_KEY: 'jwt-key' }))).toBe(
      'jwt-key',
    );
    expect(resolveAppSecret(configWith({}))).toBeUndefined();
  });
});

describe('getAppSecretKey', () => {
  it('returns sha256 of the resolved secret', () => {
    const config = configWith({ JWT_SECRET_KEY: 'jwt-key' });
    expect(getAppSecretKey(config, 'dev')).toEqual(
      createHash('sha256').update('jwt-key').digest(),
    );
  });

  it('throws in production when no secret is configured', () => {
    const config = configWith({ NODE_ENV: 'production' });
    expect(() => getAppSecretKey(config, 'dev')).toThrow(/must be set/);
  });

  it('uses the dev fallback outside production', () => {
    const config = configWith({ NODE_ENV: 'development' });
    expect(getAppSecretKey(config, 'dev')).toEqual(
      createHash('sha256').update('dev').digest(),
    );
  });
});
