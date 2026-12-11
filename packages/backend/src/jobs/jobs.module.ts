import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NotificationsModule } from '../notifications';
import { NotificationPreferencesModule } from '../notification-preferences/notification-preferences.module';
import { NotificationQueue } from './notification.queue';
import { NotificationProcessor } from './notification.processor';

@Module({
  imports: [
    NotificationsModule,
    NotificationPreferencesModule,
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (config: ConfigService) => {
        const redisUrl =
          config.get<string>('BULLMQ_REDIS_URL') ||
          config.get<string>('REDIS_URL');
        if (redisUrl) {
          const parsed = new URL(redisUrl);
          return {
            connection: {
              host: parsed.hostname,
              port: Number(parsed.port) || 6379,
              ...(parsed.username
                ? { username: decodeURIComponent(parsed.username) }
                : {}),
              ...(parsed.password
                ? { password: decodeURIComponent(parsed.password) }
                : {}),
              ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
            },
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
          connection: {
            host,
            port,
            ...(password ? { password } : {}),
          },
        };
      },
      inject: [ConfigService],
    }),
  ],
  providers: [NotificationQueue, NotificationProcessor],
  exports: [NotificationQueue],
})
export class JobsModule {}
