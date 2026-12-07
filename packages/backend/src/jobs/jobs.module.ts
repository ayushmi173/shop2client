import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NotificationsModule } from '../notifications';
import { NotificationQueue } from './notification.queue';
import { NotificationProcessor } from './notification.processor';

@Module({
  imports: [
    NotificationsModule,
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (config: ConfigService) => ({
        connection: {
          host: config.get('BULLMQ_REDIS_HOST', 'localhost'),
          port: config.get('BULLMQ_REDIS_PORT', 6379),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [NotificationQueue, NotificationProcessor],
  exports: [NotificationQueue],
})
export class JobsModule {}