import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { NotificationChannelService } from './notification-channel.service';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationChannelService],
  exports: [NotificationsService, NotificationChannelService],
})
export class NotificationsModule {}
