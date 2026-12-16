import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { VoiceCallsService } from './voice-calls.service';
import {
  ConfirmBookingByVoiceCallData,
  VOICE_CALL_QUEUE_NAME,
} from '../jobs/voice-call.queue';
import { createLogger } from '../common/logger/app-logger';
import { runWithBackgroundContext } from '../common/context/request-context';

@Processor(VOICE_CALL_QUEUE_NAME)
export class VoiceCallProcessor extends WorkerHost {
  private readonly logger = createLogger(VoiceCallProcessor.name);

  constructor(private readonly voiceCalls: VoiceCallsService) {
    super();
  }

  async process(job: Job<ConfirmBookingByVoiceCallData>) {
    return runWithBackgroundContext(
      {
        jobId: job.id ? String(job.id) : undefined,
        jobName: job.name,
        attempt: job.attemptsMade,
      },
      async () => {
        this.logger.info('Placing booking confirmation voice call', {
          event: 'voice.call.job_started',
          jobId: job.id,
          requestId: job.data.requestId,
          attemptNumber: job.data.attemptNumber,
        });
        return this.voiceCalls.initiateConfirmationCall(
          job.data.requestId,
          job.data.attemptNumber,
        );
      },
    );
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<ConfirmBookingByVoiceCallData>, error: Error) {
    this.logger.error('Voice confirmation job failed', error, {
      event: 'voice.call.job_failed',
      jobId: job.id,
      requestId: job.data.requestId,
    });
  }
}
