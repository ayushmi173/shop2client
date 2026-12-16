import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { ENV } from '../config';
import { createLogger } from '../common/logger/app-logger';
import { logCore } from '../common/logger/log-core';
import { redactText, sanitizeSql } from '../common/logger/log-redact';
import { parseQueryInfo } from './query-info';

interface QueryEvent {
  query: string;
  params: string;
  duration: number;
  target: string;
}

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = createLogger(PrismaService.name);

  constructor() {
    const initialConfig = logCore.getConfig();

    // Query events are always subscribed so slow queries and rollbacks are
    // visible even when verbose query logging is off. Normal queries are only
    // emitted at debug level, which is filtered out in staging/production.
    super({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'event', level: 'warn' },
        { emit: 'event', level: 'error' },
      ],
      errorFormat:
        initialConfig.environment === 'production' ? 'minimal' : 'pretty',
    });

    const client = this as unknown as {
      $on(event: 'query', callback: (event: QueryEvent) => void): void;
      $on(event: 'warn', callback: (event: { message: string }) => void): void;
      $on(event: 'error', callback: (event: { message: string }) => void): void;
    };

    client.$on('query', (event) => {
      // Read config per query so a running incident can enable SQL logging
      // without restarting the process.
      const config = logCore.getConfig();
      const durationMs = Math.round(event.duration * 100) / 100;
      const info = parseQueryInfo(event.query);
      const base = {
        operation: info.operation,
        model: info.model,
        transaction: info.transaction,
        target: event.target,
        durationMs,
        ...(config.debugSql
          ? {
              query: sanitizeSql(event.query),
              ...(config.logQueryParams
                ? { params: redactText(event.params) }
                : {}),
            }
          : {}),
      };

      if (info.isTransaction) {
        if (info.transaction === 'ROLLBACK') {
          this.logger.warn('Database transaction rolled back', {
            ...base,
            event: 'db.transaction.rollback',
          });
          return;
        }
        if (config.logQueries) {
          this.logger.debug('Database transaction', {
            ...base,
            event: 'db.transaction',
          });
        }
        return;
      }

      if (event.duration >= config.slowQueryMs) {
        this.logger.warn('Slow database query', {
          ...base,
          event: 'db.query.slow',
          thresholdMs: config.slowQueryMs,
          slow: true,
        });
        return;
      }

      if (config.logQueries) {
        this.logger.debug('Database query', {
          ...base,
          event: 'db.query',
        });
      }
    });

    client.$on('warn', (event) => {
      this.logger.warn('Database warning', {
        event: 'db.warning',
        detail: redactText(event.message),
      });
    });

    client.$on('error', (event) => {
      const detail = redactText(event.message);
      this.logger.error('Database error', {
        event: 'db.error',
        detail,
        transactionFailed: /transaction/i.test(detail),
      });
    });
  }

  async onModuleInit() {
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const startedAt = Date.now();
      this.logger.debug('Connecting to database', {
        event: 'db.connect.start',
        attempt,
        maxAttempts,
      });
      try {
        await this.$connect();
        this.logger.info('Connected to database', {
          event: 'db.connected',
          durationMs: Date.now() - startedAt,
          attempt,
        });
        break;
      } catch (error) {
        if (attempt === maxAttempts) {
          this.logger.error(
            'Could not connect to the database after all retries',
            error,
            { event: 'db.connect.failed', attempt, maxAttempts },
          );
          throw error;
        }
        this.logger.warn(
          `Database connection attempt ${attempt}/${maxAttempts} failed (cold start/wakeup); retrying in 2s`,
          { event: 'db.connect.retry', attempt, maxAttempts },
        );
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Disconnected from database', { event: 'db.disconnected' });
  }

  /**
   * Clean database - useful for testing
   */
  async cleanDatabase() {
    if (process.env[ENV.NODE_ENV] === 'production') {
      throw new Error('Cannot clean database in production');
    }

    const models = Reflect.ownKeys(this).filter(
      (key) =>
        typeof key === 'string' && !key.startsWith('_') && !key.startsWith('$'),
    );

    this.logger.warn('Cleaning database (non-production only)', {
      event: 'db.clean',
      modelCount: models.length,
    });

    return Promise.all(
      models.map((modelKey) => {
        const model = this[modelKey as keyof this];
        if (model && typeof (model as any).deleteMany === 'function') {
          return (model as any).deleteMany();
        }
        return null;
      }),
    );
  }
}
