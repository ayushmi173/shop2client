import { Module } from '@nestjs/common';
import { ServiceRequestsController } from './service-requests.controller';
import { ServiceRequestsService } from './service-requests.service';
import { WorkersModule } from '../workers';
import { NotificationsModule } from '../notifications';
import { JobsModule } from '../jobs';

@Module({
  imports: [WorkersModule, NotificationsModule, JobsModule],
  controllers: [ServiceRequestsController],
  providers: [ServiceRequestsService],
  exports: [ServiceRequestsService],
})
export class ServiceRequestsModule {}
