import { Queue } from 'bullmq';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const NOTIFICATION_QUEUE_NAME = 'notification-queue';

export enum NotificationJobType {
  SEND_BOOKING_NOTIFICATION = 'send-booking-notification',
  SEND_BOOKING_UPDATE = 'send-booking-update',
  SEND_OTP_SMS = 'send-otp-sms',
  SEND_OTP_WHATSAPP = 'send-otp-whatsapp',
  SEND_PUSH_NOTIFICATION = 'send-push-notification',
}

export interface SendBookingNotificationData {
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

export interface SendBookingUpdateData {
  requestId: string;
  userId: string;
  workerId: string;
  userPhone: string;
  workerPhone: string;
  status: string;
  title: string;
  message: string;
}

export interface SendOTPData {
  phone: string;
  otp: string;
  channel: 'sms' | 'whatsapp';
  expiryMinutes: number;
}

export interface SendPushData {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}

@Injectable()
export class NotificationQueue implements OnModuleInit, OnModuleDestroy {
  private queue: Queue;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    const host =
      this.config.get<string>('BULLMQ_REDIS_HOST') ||
      this.config.get<string>('REDIS_HOST', 'localhost');
    const port = Number(
      this.config.get('BULLMQ_REDIS_PORT') ?? this.config.get('REDIS_PORT', 6379),
    );
    const password =
      this.config.get<string>('BULLMQ_REDIS_PASSWORD') ||
      this.config.get<string>('REDIS_PASSWORD');

    const connection = {
      host,
      port,
      ...(password ? { password } : {}),
    };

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
  }

  async onModuleDestroy() {
    if (this.queue) {
      await this.queue.close();
    }
  }

  getQueue(): Queue {
    return this.queue;
  }

  async addBookingNotification(data: SendBookingNotificationData) {
    await this.queue.add(
      NotificationJobType.SEND_BOOKING_NOTIFICATION,
      data,
      { attempts: 3, backoff: { type: 'exponential', delay: 1000 } },
    );
  }

  async addBookingUpdate(data: SendBookingUpdateData) {
    await this.queue.add(
      NotificationJobType.SEND_BOOKING_UPDATE,
      data,
      { attempts: 3, backoff: { type: 'exponential', delay: 1000 } },
    );
  }

  async addOTP(data: SendOTPData) {
    await this.queue.add(
      data.channel === 'whatsapp'
        ? NotificationJobType.SEND_OTP_WHATSAPP
        : NotificationJobType.SEND_OTP_SMS,
      data,
      { attempts: 3, backoff: { type: 'exponential', delay: 1000 } },
    );
  }

  async addPush(data: SendPushData) {
    await this.queue.add(
      NotificationJobType.SEND_PUSH_NOTIFICATION,
      data,
      { attempts: 3, backoff: { type: 'exponential', delay: 1000 } },
    );
  }
}
