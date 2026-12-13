import { Processor, OnWorkerEvent, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import {
  NotificationJobType,
  SendBookingNotificationData,
  SendBookingUpdateData,
  SendOTPData,
  SendPushData,
} from './notification.queue';
import { NotificationChannelService } from '../notifications';
import { NotificationPreferenceService } from '../notification-preferences/notification-preferences.service';
import { ConfigService } from '@nestjs/config';
import { createLogger } from '../common/logger/app-logger';
import {
  runWithBackgroundContext,
} from '../common/context/request-context';
import { maskPhoneNumber } from '../common/logger/log-redact';

@Processor('notification-queue')
export class NotificationProcessor extends WorkerHost {
  private readonly logger = createLogger(NotificationProcessor.name);

  constructor(
    private readonly notificationChannel: NotificationChannelService,
    private readonly preferences: NotificationPreferenceService,
    private readonly config: ConfigService,
  ) {
    super();
  }

  @OnWorkerEvent('active')
  onActive(job: Job) {
    this.logger.debug('Notification job picked up', {
      event: 'job.active',
      jobId: job.id,
      jobName: job.name,
      attemptsMade: job.attemptsMade,
    });
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.debug('Notification job finished', {
      event: 'job.completed',
      jobId: job.id,
      jobName: job.name,
      attemptsMade: job.attemptsMade,
    });
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    // The detailed failure (duration, correlation id, retry decision) is
    // logged by `process`; this event only records the final BullMQ outcome.
    this.logger.debug('Notification job attempt failed', {
      event: 'job.failed',
      jobId: job.id,
      jobName: job.name,
      attemptsMade: job.attemptsMade,
      errorName: error?.name,
    });
  }

  /**
   * Runs every job inside a background context so its logs, database queries
   * and outbound calls share the correlation id of the HTTP request that
   * enqueued it.
   */
  async process(job: Job): Promise<any> {
    const correlationId = (job.data as { correlationId?: string })
      ?.correlationId;
    const maxAttempts = job.opts?.attempts ?? 1;
    const attempt = (job.attemptsMade ?? 0) + 1;

    return runWithBackgroundContext(
      {
        jobId: job.id ? String(job.id) : undefined,
        jobName: job.name,
        attempt,
        correlationId,
      },
      async () => {
        const startedAt = process.hrtime.bigint();
        this.logger.info('Notification job started', {
          event: 'job.started',
          jobId: job.id,
          jobName: job.name,
          attempt,
          maxAttempts,
        });

        try {
          const result = await this.dispatch(job);
          this.logger.info('Notification job succeeded', {
            event: 'job.succeeded',
            jobId: job.id,
            jobName: job.name,
            attempt,
            maxAttempts,
            durationMs: roundDuration(startedAt),
          });
          return result;
        } catch (error) {
          this.logger.error('Notification job failed', error, {
            event: 'job.errored',
            jobId: job.id,
            jobName: job.name,
            attempt,
            maxAttempts,
            willRetry: attempt < maxAttempts,
            durationMs: roundDuration(startedAt),
          });
          throw error;
        }
      },
    );
  }

  private dispatch(job: Job): Promise<any> {
    switch (job.name) {
      case NotificationJobType.SEND_BOOKING_NOTIFICATION:
        return this.handleSendBookingNotification(
          job as Job<SendBookingNotificationData>,
        );
      case NotificationJobType.SEND_BOOKING_UPDATE:
        return this.handleSendBookingUpdate(job as Job<SendBookingUpdateData>);
      case NotificationJobType.SEND_OTP_SMS:
        return this.handleSendOTPSMS(job as Job<SendOTPData>);
      case NotificationJobType.SEND_OTP_WHATSAPP:
        return this.handleSendOTPWhatsApp(job as Job<SendOTPData>);
      case NotificationJobType.SEND_PUSH_NOTIFICATION:
        return this.handleSendPush(job as Job<SendPushData>);
      default:
        this.logger.warn('Unknown notification job type', {
          event: 'job.unknown',
          jobId: job.id,
          jobName: job.name,
        });
        return Promise.resolve({ success: false, error: 'Unknown job type' });
    }
  }

  // ============================================
  // Send Booking Notification (new booking created)
  // ============================================

  async handleSendBookingNotification(job: Job<SendBookingNotificationData>) {
    const {
      workerPhone,
      userPhone,
      userName,
      workerName,
      requestTitle,
      requestDescription,
      requestNumber,
      requestId,
      userId,
    } = job.data;

    this.logger.info('Sending booking notification', {
      event: 'job.booking.notify',
      requestId,
      requestNumber,
      workerId: job.data.workerId,
    });

    const [workerPrefs, userPrefs] = await Promise.all([
      this.preferences.getOrCreate(job.data.workerId),
      this.preferences.getOrCreate(userId),
    ]);

    // Send WhatsApp to worker about new booking request
    if (workerPhone && workerPrefs.whatsapp) {
      await this.notificationChannel.sendWhatsApp({
        phone: workerPhone,
        templateName: 'booking_confirmed',
        params: [workerName, requestTitle, requestNumber],
        type: 'BOOKING',
      });
    }

    // Send SMS to user with booking confirmation
    if (userPhone && userPrefs.sms) {
      await this.notificationChannel.sendSms({
        phone: userPhone,
        message: `Your request ${requestNumber} for "${requestTitle}" was sent to ${workerName}. You’ll hear when they respond.`,
        type: 'BOOKING',
      });
    }

    // Send push notification to worker
    if (workerPrefs.push) {
      await this.notificationChannel.sendPush({
        userId: job.data.workerId,
        title: 'New Booking Request',
        body: `${userName}: ${requestDescription}`.slice(0, 240),
        data: { requestId, type: 'BOOKING' },
      });
    }

    if (userPrefs.push) {
      await this.notificationChannel.sendPush({
        userId,
        title: 'Booking request sent',
        body: `Your request was sent to ${workerName}. You’ll hear when they respond.`,
        data: { requestId, type: 'BOOKING' },
      });
    }

    return { success: true };
  }

  // ============================================
  // Send Booking Update (status changes)
  // ============================================

  async handleSendBookingUpdate(job: Job<SendBookingUpdateData>) {
    const { userPhone, workerPhone, status, title, message, userId, workerId } =
      job.data;

    this.logger.info('Sending booking update', {
      event: 'job.booking.update',
      status,
      requestId: job.data.requestId,
    });

    const [userPrefs, workerPrefs] = await Promise.all([
      this.preferences.getOrCreate(userId),
      this.preferences.getOrCreate(workerId),
    ]);

    // Notify user
    if (userPhone && userPrefs.sms) {
      await this.notificationChannel.sendSms({
        phone: userPhone,
        message: `[MistriPe] ${message}`,
        type: 'BOOKING',
      });
    }

    // Notify worker
    if (workerPhone && workerPrefs.sms) {
      await this.notificationChannel.sendSms({
        phone: workerPhone,
        message: `[MistriPe] ${message}`,
        type: 'BOOKING',
      });
    }

    // Push to user
    if (userPrefs.push) {
      await this.notificationChannel.sendPush({
        userId,
        title,
        body: message,
        data: { type: 'BOOKING_UPDATE' },
      });
    }

    // Push to worker
    if (workerPrefs.push) {
      await this.notificationChannel.sendPush({
        userId: workerId,
        title,
        body: message,
        data: { type: 'BOOKING_UPDATE' },
      });
    }

    return { success: true };
  }

  // ============================================
  // Send OTP via SMS
  // ============================================

  async handleSendOTPSMS(job: Job<SendOTPData>) {
    const { phone, otp, expiryMinutes } = job.data;

    // Never log the OTP itself; masked phone is enough to debug delivery.
    this.logger.info('Sending OTP SMS', {
      event: 'job.otp.sms',
      phone: maskPhoneNumber(phone),
    });

    return this.notificationChannel.sendSms({
      phone,
      message: `Your MistriPe OTP is: ${otp}. Valid for ${expiryMinutes} minutes.`,
      type: 'OTP',
    });
  }

  // ============================================
  // Send OTP via WhatsApp
  // ============================================

  async handleSendOTPWhatsApp(job: Job<SendOTPData>) {
    const { phone, otp, expiryMinutes } = job.data;

    this.logger.info('Sending OTP WhatsApp', {
      event: 'job.otp.whatsapp',
      phone: maskPhoneNumber(phone),
    });

    return this.notificationChannel.sendWhatsApp({
      phone,
      templateName: this.config.get('WHATSAPP_TEMPLATE_OTP', 'otp_code'),
      params: [otp, String(expiryMinutes)],
      type: 'OTP',
    });
  }

  // ============================================
  // Send Push Notification
  // ============================================

  async handleSendPush(job: Job<SendPushData>) {
    const { userId, title, body, data } = job.data;

    const allowed = await this.preferences.checkPushAllowed(userId);
    if (!allowed) {
      return { success: true, skipped: true };
    }

    this.logger.info('Sending push notification', {
      event: 'job.push',
      userId,
    });

    return this.notificationChannel.sendPush({
      userId,
      title,
      body,
      data,
    });
  }
}

function roundDuration(startedAt: bigint): number {
  return Math.round((Number(process.hrtime.bigint() - startedAt) / 1_000_000) * 100) / 100;
}
