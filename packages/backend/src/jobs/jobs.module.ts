import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NotificationsModule } from '../notifications';
import { NotificationPreferencesModule } from '../notification-preferences/notification-preferences.module';
import { NotificationQueue } from './notification.queue';
import { NotificationProcessor } from './notification.processor';
import { getBullRedisConnection } from './redis-connection';

@Module({
  imports: [
    NotificationsModule,
    NotificationPreferencesModule,
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (config: ConfigService) => ({
        connection: getBullRedisConnection(config),
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [NotificationQueue, NotificationProcessor],
  exports: [NotificationQueue],
})
export class JobsModule {}
