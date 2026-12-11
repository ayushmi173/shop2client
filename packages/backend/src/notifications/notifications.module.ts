import { Global, Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { SupportController } from './support.controller';
import { NotificationsService } from './notifications.service';
import { NotificationChannelService } from './notification-channel.service';
import { RealtimeEventsService } from './realtime-events.service';

@Global()
@Module({
  controllers: [NotificationsController, SupportController],
  providers: [
    NotificationsService,
    NotificationChannelService,
    RealtimeEventsService,
  ],
  exports: [
    NotificationsService,
    NotificationChannelService,
    RealtimeEventsService,
  ],
})
export class NotificationsModule {}
