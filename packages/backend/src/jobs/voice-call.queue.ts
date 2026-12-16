import { Queue, type JobsOptions } from 'bullmq';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getBullRedisConnection } from './redis-connection';
import { createLogger } from '../common/logger/app-logger';
import { AppKeys } from '../common/constants';

export const VOICE_CALL_QUEUE_NAME = AppKeys.voiceCallQueue;

export enum VoiceCallJobType {
  CONFIRM_BOOKING = 'confirm-booking-by-voice-call',
}

export interface ConfirmBookingByVoiceCallData {
  requestId: string;
  /** 1-based call-attempt number this job represents. */
  attemptNumber: number;
}

/**
 * Producer side of the voice-call queue. Lives in JobsModule (like
 * NotificationQueue) so ServiceRequestsService can enqueue calls without
 * depending on the voice-calls module, avoiding a circular import with the
 * module that needs ServiceRequestsService for the accept/reject decision.
 */
@Injectable()
export class VoiceCallQueue implements OnModuleInit, OnModuleDestroy {
  private readonly logger = createLogger(VoiceCallQueue.name);
  private queue: Queue;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    this.queue = new Queue(VOICE_CALL_QUEUE_NAME, {
      connection: getBullRedisConnection(this.config),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    });
    this.logger.log('Voice-call queue initialised', {
      event: 'queue.init',
      queue: VOICE_CALL_QUEUE_NAME,
    });
  }

  async onModuleDestroy() {
    if (this.queue) {
      await this.queue.close();
      this.logger.log('Voice-call queue closed', {
        event: 'queue.closed',
        queue: VOICE_CALL_QUEUE_NAME,
      });
    }
  }

  async enqueueConfirmation(
    data: ConfirmBookingByVoiceCallData,
    options?: JobsOptions,
  ) {
    // jobId also deduplicates double-enqueues for the same attempt.
    const jobId = `voice-confirm-${data.requestId}-${data.attemptNumber}`;
    const job = await this.queue.add(VoiceCallJobType.CONFIRM_BOOKING, data, {
      jobId,
      ...options,
    });
    this.logger.debug('Voice confirmation call enqueued', {
      event: 'queue.enqueued',
      queue: VOICE_CALL_QUEUE_NAME,
      jobId: job.id,
      requestId: data.requestId,
      attemptNumber: data.attemptNumber,
    });
    return job;
  }
}
