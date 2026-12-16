import { ENV, ENV_KEYS, ENV_SCHEMA_KEYS, envSchema, validateEnv } from './env';

const minimal = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/mistripe',
};

describe('environment configuration', () => {
  it('declares each variable name once', () => {
    expect(new Set(ENV_KEYS).size).toBe(ENV_KEYS.length);
  });

  it('has a schema rule for every declared variable', () => {
    expect([...ENV_SCHEMA_KEYS].sort()).toEqual([...ENV_KEYS].sort());
  });

  it('validates a minimal configuration', () => {
    expect(() => validateEnv({ ...minimal })).not.toThrow();
  });

  it('requires DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('treats blank values as unset', () => {
    expect(() =>
      validateEnv({ ...minimal, JWT_SECRET_KEY: '   ' }),
    ).not.toThrow();
  });

  it('rejects a malformed URL', () => {
    expect(() => validateEnv({ ...minimal, BACKEND_URL: 'not-a-url' })).toThrow(
      /BACKEND_URL/,
    );
  });

  it('rejects an unknown enum value', () => {
    expect(() => validateEnv({ ...minimal, NODE_ENV: 'prod' })).toThrow(
      /NODE_ENV/,
    );
  });

  it('requires a signing secret in production', () => {
    expect(() =>
      validateEnv({ ...minimal, [ENV.NODE_ENV]: 'production' }),
    ).toThrow(new RegExp(ENV.JWT_SECRET_KEY));
  });

  it('accepts a JWT secret in production', () => {
    expect(() =>
      validateEnv({
        ...minimal,
        [ENV.NODE_ENV]: 'production',
        [ENV.JWT_SECRET_KEY]: 'x'.repeat(32),
      }),
    ).not.toThrow();
  });

  it('accepts a password encryption key in production', () => {
    expect(() =>
      validateEnv({
        ...minimal,
        [ENV.NODE_ENV]: 'production',
        [ENV.PASSWORD_ENCRYPTION_KEY]: 'k'.repeat(32),
      }),
    ).not.toThrow();
  });

  it('parses boolean flags', () => {
    const result = envSchema.safeParse({
      ...minimal,
      [ENV.ALLOW_MOCK_NOTIFICATIONS]: 'true',
    });
    expect(result.success).toBe(true);
  });
});
