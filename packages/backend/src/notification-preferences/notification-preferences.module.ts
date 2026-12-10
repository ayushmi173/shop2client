import { Module } from '@nestjs/common';
import { NotificationPreferenceService } from './notification-preferences.service';
import { NotificationPreferencesController } from './notification-preferences.controller';
import { PrismaModule } from '../prisma';

@Module({
  imports: [PrismaModule],
  controllers: [NotificationPreferencesController],
  providers: [NotificationPreferenceService],
  exports: [NotificationPreferenceService],
})
export class NotificationPreferencesModule {}
