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
    this.logger.log(`Processing job ${job.id} (${job.name})`);
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.log(`Completed job ${job.id} (${job.name})`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`Failed job ${job.id} (${job.name}): ${error.message}`);
  }

  async process(job: Job): Promise<any> {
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
        this.logger.warn(`Unknown job type: ${job.name}`);
        return { success: false, error: 'Unknown job type' };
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

    this.logger.log(
      `Sending booking notification for request ${requestNumber}`,
    );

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

    this.logger.log(`Sending booking update: ${status}`);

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

    this.logger.log(`Sending OTP SMS to ${phone}`);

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

    this.logger.log(`Sending OTP WhatsApp to ${phone}`);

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

    this.logger.log(`Sending push to user ${userId}`);

    return this.notificationChannel.sendPush({
      userId,
      title,
      body,
      data,
    });
  }
}
