import { Queue, type JobsOptions } from 'bullmq';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ENV } from '../config';
import { getBullRedisConnection } from './redis-connection';
import { createLogger } from '../common/logger/app-logger';
import { getCorrelationId } from '../common/context/request-context';
import { AppKeys } from '../common/constants';

export const NOTIFICATION_QUEUE_NAME = AppKeys.notificationQueue;

export enum NotificationJobType {
  SEND_BOOKING_NOTIFICATION = 'send-booking-notification',
  SEND_BOOKING_UPDATE = 'send-booking-update',
  SEND_OTP_SMS = 'send-otp-sms',
  SEND_OTP_WHATSAPP = 'send-otp-whatsapp',
  SEND_PUSH_NOTIFICATION = 'send-push-notification',
  ESCALATE_BOOKING_BY_CALL = 'escalate-booking-by-call',
  EXPIRE_UNANSWERED_BOOKING = 'expire-unanswered-booking',
}

interface CorrelatedJobData {
  /** Propagated from the HTTP request so job logs join the same trace. */
  correlationId?: string;
}

export interface SendBookingNotificationData extends CorrelatedJobData {
  requestId: string;
  userId: string;
  workerId: string;
  userPhone: string;
  workerPhone: string;
  userName: string;
  workerName: string;
  requestTitle: string;
  requestDescription: string;
  requestNumber: string;
}

export interface SendBookingUpdateData extends CorrelatedJobData {
  requestId: string;
  userId: string;
  workerId: string;
  userPhone: string;
  workerPhone: string;
  status: string;
  title: string;
  message: string;
}

export interface SendOTPData extends CorrelatedJobData {
  phone: string;
  otp: string;
  channel: 'sms' | 'whatsapp';
  expiryMinutes: number;
}

export interface SendPushData extends CorrelatedJobData {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}

export interface BookingEscalationData extends CorrelatedJobData {
  requestId: string;
  workerId: string;
  workerPhone: string;
  workerName: string;
  requestTitle: string;
  requestNumber: string;
}

@Injectable()
export class NotificationQueue implements OnModuleInit, OnModuleDestroy {
  private readonly logger = createLogger(NotificationQueue.name);
  private queue: Queue;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    const connection = getBullRedisConnection(this.config);

    this.queue = new Queue(NOTIFICATION_QUEUE_NAME, {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    });

    this.logger.log('Notification queue initialised', {
      event: 'queue.init',
      queue: NOTIFICATION_QUEUE_NAME,
    });
  }

  async onModuleDestroy() {
    if (this.queue) {
      await this.queue.close();
      this.logger.log('Notification queue closed', {
        event: 'queue.closed',
        queue: NOTIFICATION_QUEUE_NAME,
      });
    }
  }

  getQueue(): Queue {
    return this.queue;
  }

  private async enqueue<T extends CorrelatedJobData>(
    name: NotificationJobType,
    data: T,
    options?: JobsOptions,
  ) {
    const payload: T = { ...data, correlationId: getCorrelationId() };
    const job = await this.queue.add(name, payload, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
      ...options,
    });

    this.logger.debug('Notification job enqueued', {
      event: 'queue.enqueued',
      queue: NOTIFICATION_QUEUE_NAME,
      jobId: job.id,
      jobName: name,
      correlationId: payload.correlationId,
    });

    return job;
  }

  async addBookingNotification(data: SendBookingNotificationData) {
    return this.enqueue(NotificationJobType.SEND_BOOKING_NOTIFICATION, data);
  }

  async addBookingUpdate(data: SendBookingUpdateData) {
    return this.enqueue(NotificationJobType.SEND_BOOKING_UPDATE, data);
  }

  async addOTP(data: SendOTPData) {
    return this.enqueue(
      data.channel === 'whatsapp'
        ? NotificationJobType.SEND_OTP_WHATSAPP
        : NotificationJobType.SEND_OTP_SMS,
      data,
    );
  }

  async addPush(data: SendPushData) {
    return this.enqueue(NotificationJobType.SEND_PUSH_NOTIFICATION, data);
  }

  async addBookingEscalation(data: BookingEscalationData) {
    const reminderDelayMinutes = this.config.get<number>(
      ENV.BOOKING_CALL_AFTER_MINUTES,
      10,
    );
    const responseDeadlineMinutes = this.config.get<number>(
      ENV.BOOKING_RESPONSE_DEADLINE_MINUTES,
      30,
    );

    await Promise.all([
      this.enqueue(NotificationJobType.ESCALATE_BOOKING_BY_CALL, data, {
        delay: Math.max(0, reminderDelayMinutes) * 60 * 1000,
        jobId: `booking-call-${data.requestId}`,
        attempts: 1,
      }),
      this.enqueue(NotificationJobType.EXPIRE_UNANSWERED_BOOKING, data, {
        delay:
          Math.max(reminderDelayMinutes, responseDeadlineMinutes) * 60 * 1000,
        jobId: `booking-expire-${data.requestId}`,
        attempts: 3,
      }),
    ]);
  }
}
