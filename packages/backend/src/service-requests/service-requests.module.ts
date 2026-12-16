import { Module } from '@nestjs/common';
import { ServiceRequestsController } from './service-requests.controller';
import { ServiceRequestsService } from './service-requests.service';
import { WorkersModule } from '../workers';
import { NotificationsModule } from '../notifications';
import { JobsModule } from '../jobs';
import { VoiceCallsModule } from '../voice-calls/voice-calls.module';

@Module({
  // VoiceCallsModule forwardRefs this module (decision callbacks call
  // ServiceRequestsService.accept/rejectRequest).
  imports: [WorkersModule, NotificationsModule, JobsModule, VoiceCallsModule],
  controllers: [ServiceRequestsController],
  providers: [ServiceRequestsService],
  exports: [ServiceRequestsService],
})
export class ServiceRequestsModule {}
