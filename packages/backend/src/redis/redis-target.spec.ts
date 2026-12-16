import { ConfigService } from '@nestjs/config';
import { resolveRedisTarget } from './redis-target';

const configWith = (values: Record<string, string | number | undefined>) =>
  ({ get: (key: string, fallback?: unknown) => values[key] ?? fallback }) as unknown as ConfigService;

describe('resolveRedisTarget', () => {
  it('defaults to localhost when nothing is configured', () => {
    const target = resolveRedisTarget(configWith({}));
    expect(target).toEqual({
      host: 'localhost',
      port: 6379,
      db: 0,
      tls: false,
    });
    expect(target.url).toBeUndefined();
  });

  it('prefers REDIS_URL and parses host, port, db and plain protocol', () => {
    const target = resolveRedisTarget(
      configWith({
        REDIS_URL: 'redis://user:secret@redis.example.com:6380/2',
        REDIS_HOST: 'ignored-host',
        REDIS_PORT: '6000',
        REDIS_DB: '5',
      }),
    );
    expect(target).toMatchObject({
      url: 'redis://user:secret@redis.example.com:6380/2',
      host: 'redis.example.com',
      port: 6380,
      username: 'user',
      password: 'secret',
      db: 2,
      tls: false,
    });
  });

  it('enables TLS from a rediss:// URL', () => {
    const target = resolveRedisTarget(
      configWith({ REDIS_URL: 'rediss://:p%40ss@upstash.example.com:6379' }),
    );
    expect(target.tls).toBe(true);
    expect(target.password).toBe('p@ss');
    expect(target.port).toBe(6379);
  });

  it('uses host/port/password/db fallback when no URL is set', () => {
    const target = resolveRedisTarget(
      configWith({
        REDIS_HOST: '10.0.0.5',
        REDIS_PORT: '6380',
        REDIS_PASSWORD: 'pw',
        REDIS_DB: '3',
      }),
    );
    expect(target).toEqual({
      host: '10.0.0.5',
      port: 6380,
      password: 'pw',
      db: 3,
      tls: false,
    });
  });

  it('enables TLS for the host/port fallback via REDIS_TLS', () => {
    const target = resolveRedisTarget(
      configWith({ REDIS_HOST: 'tls.example.com', REDIS_TLS: 'true' }),
    );
    expect(target.tls).toBe(true);
  });

  it('lets BULLMQ_REDIS_TLS override REDIS_TLS for BullMQ', () => {
    const sharedTrue = configWith({ REDIS_TLS: 'true', BULLMQ_REDIS_TLS: 'false' });
    expect(resolveRedisTarget(sharedTrue, 'bullmq').tls).toBe(false);
    expect(resolveRedisTarget(sharedTrue, 'app').tls).toBe(true);

    const tokens = configWith({ REDIS_TLS: '0', BULLMQ_REDIS_TLS: 'yes' });
    expect(resolveRedisTarget(tokens, 'bullmq').tls).toBe(true);
    expect(resolveRedisTarget(tokens, 'app').tls).toBe(false);
  });

  it('prefers BULLMQ_REDIS_URL over REDIS_URL for BullMQ only', () => {
    const values = {
      REDIS_URL: 'redis://shared:6379/0',
      BULLMQ_REDIS_URL: 'rediss://queue:6380/1',
    };
    expect(resolveRedisTarget(configWith(values), 'bullmq')).toMatchObject({
      url: 'rediss://queue:6380/1',
      host: 'queue',
      port: 6380,
      db: 1,
      tls: true,
    });
    expect(resolveRedisTarget(configWith(values), 'app')).toMatchObject({
      url: 'redis://shared:6379/0',
      tls: false,
    });
  });

  it('uses BULLMQ_REDIS_* host/port/password with shared db fallback', () => {
    const target = resolveRedisTarget(
      configWith({
        REDIS_HOST: 'shared-host',
        REDIS_PORT: '6379',
        REDIS_PASSWORD: 'shared-pw',
        REDIS_DB: '4',
        BULLMQ_REDIS_HOST: 'queue-host',
        BULLMQ_REDIS_PORT: '6380',
        BULLMQ_REDIS_PASSWORD: 'queue-pw',
      }),
      'bullmq',
    );
    expect(target).toEqual({
      host: 'queue-host',
      port: 6380,
      password: 'queue-pw',
      db: 4,
      tls: false,
    });
  });

  it('rejects URLs that are not redis:// or rediss://', () => {
    expect(() =>
      resolveRedisTarget(configWith({ REDIS_URL: 'http://redis.example.com' })),
    ).toThrow(/redis:\/\/ or rediss:\/\//);
  });
});
