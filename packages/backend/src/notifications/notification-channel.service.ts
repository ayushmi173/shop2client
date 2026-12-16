import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ENV } from '../config';
import { PrismaService } from '../prisma';
import { RedisKeys, RedisService } from '../redis';
import type {
  SendSmsDto,
  SendWhatsAppDto,
  SendPushDto,
  ChannelSendResult,
} from './dto';
import { createLogger } from '../common/logger/app-logger';
import { loggedFetch } from '../common/logger/external-request';
import { maskPhoneNumber } from '../common/logger/log-redact';
import { normalizeIndianPhone } from '../voice-calls/providers/voice-provider.interface';
import { Trace } from '../common/logger/trace.decorator';
import {
  isMockNotificationsAllowed,
  isMockNotificationsMisconfigured,
} from './mock-mode';

@Injectable()
export class NotificationChannelService {
  private readonly logger = createLogger(NotificationChannelService.name);
  private readonly smsProvider: string;
  private readonly voiceProvider: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly config: ConfigService,
  ) {
    this.smsProvider = this.config.get(ENV.SMS_PROVIDER, 'mock');
    this.voiceProvider = this.config.get(ENV.VOICE_PROVIDER, 'disabled');

    if (
      isMockNotificationsMisconfigured(
        this.config.get(ENV.NODE_ENV),
        this.config.get(ENV.ALLOW_MOCK_NOTIFICATIONS),
      )
    ) {
      // Fail loudly in the logs but keep the process up: the runtime ignores
      // the flag below, so real providers are used regardless. The health
      // endpoint also reports this as a misconfiguration until it is removed.
      this.logger.error(
        'ALLOW_MOCK_NOTIFICATIONS is set in production and is being ignored. Configure real SMS/WhatsApp/push providers.',
        { event: 'notification.mock.ignored' },
      );
    }

    if (!this.isMockAllowed()) {
      const missing: string[] = [];
      if (this.smsProvider === 'mock') missing.push('SMS_PROVIDER');
      if (this.smsProvider === 'msg91' && !this.config.get(ENV.MSG91_AUTHKEY)) {
        missing.push('MSG91_AUTHKEY');
      }
      if (this.smsProvider === 'twilio') {
        if (!this.config.get(ENV.TWILIO_ACCOUNT_SID))
          missing.push('TWILIO_ACCOUNT_SID');
        if (!this.config.get(ENV.TWILIO_AUTH_TOKEN))
          missing.push('TWILIO_AUTH_TOKEN');
        if (!this.config.get(ENV.TWILIO_PHONE_NUMBER))
          missing.push('TWILIO_PHONE_NUMBER');
      }
      if (this.smsProvider === 'exotel') {
        if (!this.config.get(ENV.EXOTEL_ACCOUNT_SID))
          missing.push('EXOTEL_ACCOUNT_SID');
        if (!this.config.get(ENV.EXOTEL_API_KEY)) missing.push('EXOTEL_API_KEY');
        if (!this.config.get(ENV.EXOTEL_API_SECRET))
          missing.push('EXOTEL_API_SECRET');
        if (!this.exotelSenderId()) missing.push('EXOTEL_SENDER_ID');
      }
      if (!this.config.get(ENV.WHATSAPP_ACCESS_TOKEN))
        missing.push('WHATSAPP_ACCESS_TOKEN');
      if (!this.config.get(ENV.WHATSAPP_PHONE_NUMBER_ID)) {
        missing.push('WHATSAPP_PHONE_NUMBER_ID');
      }
      if (!this.config.get(ENV.EXPO_ACCESS_TOKEN))
        missing.push('EXPO_ACCESS_TOKEN');

      if (missing.length > 0) {
        throw new Error(
          `Production notification providers are incomplete. Missing: ${missing.join(
            ', ',
          )}`,
        );
      }
    }
  }

  /**
   * Mock delivery must never be treated as success in production. Returning
   * `true` here would make an undelivered OTP look sent and silently drop
   * booking alerts, so the flag only applies outside production.
   */
  private isMockAllowed(): boolean {
    return isMockNotificationsAllowed(this.config.get(ENV.NODE_ENV));
  }

  // ============================================
  // SMS
  // ============================================

  @Trace('Sending an SMS message')
  async sendSms(dto: SendSmsDto): Promise<ChannelSendResult> {
    const rateLimitKey = RedisKeys.smsRateLimit(dto.phone);
    const { allowed, resetIn } = await this.redis.checkRateLimit(
      rateLimitKey,
      5,
      60,
    );

    if (!allowed) {
      throw new BadRequestException({
        code: 'SMS_RATE_LIMITED',
        message: `Too many SMS requests. Try again in ${resetIn} seconds`,
      });
    }

    let result: ChannelSendResult;

    switch (this.smsProvider) {
      case 'msg91':
        result = await this.sendViaMsg91(dto);
        break;
      case 'twilio':
        result = await this.sendViaTwilio(dto);
        break;
      case 'exotel':
        result = await this.sendViaExotel(dto);
        break;
      case 'mock':
      default:
        result = await this.sendViaMockSms(dto);
        break;
    }

    await this.logOutboundMessage({
      phone: dto.phone,
      channel: 'SMS',
      type: dto.type,
      status: result.success ? 'SENT' : 'FAILED',
      provider: result.provider,
      providerMsgId: result.providerMessageId,
      error: result.error,
    });

    return result;
  }

  private async sendViaMockSms(dto: SendSmsDto): Promise<ChannelSendResult> {
    if (!this.isMockAllowed()) {
      this.logger.error('SMS provider is configured as mock in production');
      return {
        success: false,
        channel: 'SMS',
        provider: 'mock',
        error: 'SMS provider is not configured',
      };
    }
    // Never log the message body: OTP and booking notifications contain PII.
    this.logger.info('Mock SMS suppressed (non-production)', {
      event: 'notification.sms.mock',
      channel: 'SMS',
      type: dto.type,
      phone: maskPhoneNumber(dto.phone),
    });
    return { success: true, channel: 'SMS', provider: 'mock' };
  }

  private async sendViaMsg91(dto: SendSmsDto): Promise<ChannelSendResult> {
    const authKey = this.config.get(ENV.MSG91_AUTHKEY);
    const senderId = this.config.get(ENV.MSG91_SENDER_ID, 'MISTRI');

    if (!authKey) {
      this.logger.warn('MSG91_AUTHKEY not configured, falling back to mock');
      return this.sendViaMockSms(dto);
    }

    try {
      const response = await this.fetchWithLogging(
        'msg91',
        'https://api.msg91.com/api/v5/sms/send?country=91',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            authkey: authKey,
          },
          body: JSON.stringify({
            sender: senderId,
            route: '4',
            messages: [{ to: [dto.phone], text: dto.message }],
          }),
        },
      );

      const data = await response.json();

      if (data.type === 'success') {
        return {
          success: true,
          channel: 'SMS',
          provider: 'msg91',
          providerMessageId: data.requestId,
        };
      }

      return {
        success: false,
        channel: 'SMS',
        provider: 'msg91',
        error: data.message || 'MSG91 API error',
      };
    } catch (error) {
      this.logger.error('MSG91 SMS failed', error, {
        event: 'notification.sms.failed',
        provider: 'msg91',
        phone: maskPhoneNumber(dto.phone),
      });
      return {
        success: false,
        channel: 'SMS',
        provider: 'msg91',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  private async sendViaTwilio(dto: SendSmsDto): Promise<ChannelSendResult> {
    const accountSid = this.config.get(ENV.TWILIO_ACCOUNT_SID);
    const authToken = this.config.get(ENV.TWILIO_AUTH_TOKEN);
    const fromNumber = this.config.get(ENV.TWILIO_PHONE_NUMBER);

    if (!accountSid || !authToken || !fromNumber) {
      this.logger.warn(
        'Twilio credentials not configured, falling back to mock',
      );
      return this.sendViaMockSms(dto);
    }

    try {
      const response = await this.fetchWithLogging(
        'twilio',
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Basic ${Buffer.from(
              `${accountSid}:${authToken}`,
            ).toString('base64')}`,
          },
          body: new URLSearchParams({
            From: fromNumber,
            To: dto.phone,
            Body: dto.message,
          }),
        },
      );

      const data = await response.json();

      if (response.ok) {
        return {
          success: true,
          channel: 'SMS',
          provider: 'twilio',
          providerMessageId: data.sid,
        };
      }

      return {
        success: false,
        channel: 'SMS',
        provider: 'twilio',
        error: data.message || 'Twilio API error',
      };
    } catch (error) {
      this.logger.error('Twilio SMS failed', error, {
        event: 'notification.sms.failed',
        provider: 'twilio',
        phone: maskPhoneNumber(dto.phone),
      });
      return {
        success: false,
        channel: 'SMS',
        provider: 'twilio',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /** Sender ID or ExoPhone used as the From value for Exotel SMS. */
  private exotelSenderId(): string | undefined {
    return (
      this.config.get<string>(ENV.EXOTEL_SENDER_ID) ||
      this.config.get<string>(ENV.EXOTEL_VIRTUAL_NUMBER) ||
      undefined
    );
  }

  private async sendViaExotel(dto: SendSmsDto): Promise<ChannelSendResult> {
    const accountSid = this.config.get<string>(ENV.EXOTEL_ACCOUNT_SID);
    const apiKey = this.config.get<string>(ENV.EXOTEL_API_KEY);
    const apiToken = this.config.get<string>(ENV.EXOTEL_API_SECRET);
    const from = this.exotelSenderId();

    if (!accountSid || !apiKey || !apiToken || !from) {
      this.logger.warn('Exotel SMS credentials not configured');
      return {
        success: false,
        channel: 'SMS',
        provider: 'exotel',
        error: 'Exotel SMS is not configured',
      };
    }

    const to = normalizeIndianPhone(dto.phone);
    if (!to) {
      return {
        success: false,
        channel: 'SMS',
        provider: 'exotel',
        error: 'Invalid phone number',
      };
    }

    const body = new URLSearchParams({
      From: from,
      To: to,
      Body: dto.message,
      SmsType: 'transactional',
    });
    const templateId = this.config.get<string>(ENV.EXOTEL_SMS_TEMPLATE_ID);
    if (templateId) body.set('DltTemplateId', templateId);
    const dltEntityId = this.config.get<string>(ENV.EXOTEL_DLT_ENTITY_ID);
    if (dltEntityId) body.set('DltEntityId', dltEntityId);

    try {
      const response = await this.fetchWithLogging(
        'exotel',
        `https://api.exotel.com/v1/Accounts/${accountSid}/Sms/send`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Basic ${Buffer.from(`${apiKey}:${apiToken}`).toString('base64')}`,
          },
          body,
        },
      );
      const data = (await response.json().catch(() => ({}))) as {
        SMSMessage?: { Sid?: string; Status?: string };
        RestException?: { Message?: string };
      };

      if (response.ok && data.SMSMessage?.Sid) {
        return {
          success: true,
          channel: 'SMS',
          provider: 'exotel',
          providerMessageId: data.SMSMessage.Sid,
        };
      }

      return {
        success: false,
        channel: 'SMS',
        provider: 'exotel',
        error:
          data.RestException?.Message ||
          data.SMSMessage?.Status ||
          `Exotel API error (HTTP ${response.status})`,
      };
    } catch (error) {
      this.logger.error('Exotel SMS failed', error, {
        event: 'notification.sms.failed',
        provider: 'exotel',
        phone: maskPhoneNumber(dto.phone),
      });
      return {
        success: false,
        channel: 'SMS',
        provider: 'exotel',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Places a transactional reminder call for a booking that is still waiting
   * for worker acceptance. The call never accepts a booking on the worker's
   * behalf; it asks them to open the app and respond there.
   */
  async callWorkerForBooking(input: {
    phone: string;
    workerName: string;
    requestTitle: string;
    requestNumber: string;
  }): Promise<ChannelSendResult> {
    if (this.voiceProvider !== 'twilio') {
      this.logger.info('Booking voice call skipped; provider is disabled', {
        event: 'notification.voice.skipped',
        provider: this.voiceProvider,
      });
      return {
        success: false,
        channel: 'VOICE',
        provider: this.voiceProvider,
        error: 'Voice provider is not enabled',
      };
    }

    const accountSid = this.config.get(ENV.TWILIO_ACCOUNT_SID);
    const authToken = this.config.get(ENV.TWILIO_AUTH_TOKEN);
    const fromNumber = this.config.get(ENV.TWILIO_PHONE_NUMBER);
    if (!accountSid || !authToken || !fromNumber) {
      this.logger.warn('Twilio voice call skipped; credentials are missing', {
        event: 'notification.voice.not_configured',
      });
      return {
        success: false,
        channel: 'VOICE',
        provider: 'twilio',
        error: 'Twilio voice credentials are not configured',
      };
    }

    const safeTitle = input.requestTitle.replace(/[<>&"']/g, ' ').slice(0, 100);
    const workerName = input.workerName.replace(/[<>&"']/g, ' ').slice(0, 60);
    const twiml =
      `<Response><Say language="en-IN">Hello ${workerName}. ` +
      `You have a pending MistriPe service request for ${safeTitle}, ` +
      `request number ${input.requestNumber}. The customer is waiting for your ` +
      `response. Please open the MistriPe app to accept or decline. ` +
      `This call does not confirm the booking. Thank you.</Say></Response>`;

    try {
      const response = await this.fetchWithLogging(
        'twilio',
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls.json`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Basic ${Buffer.from(
              `${accountSid}:${authToken}`,
            ).toString('base64')}`,
          },
          body: new URLSearchParams({
            From: fromNumber,
            To: input.phone,
            Twiml: twiml,
          }),
        },
      );
      const data = (await response.json()) as {
        sid?: string;
        message?: string;
      };
      const result: ChannelSendResult = response.ok
        ? {
            success: true,
            channel: 'VOICE',
            provider: 'twilio',
            providerMessageId: data.sid,
          }
        : {
            success: false,
            channel: 'VOICE',
            provider: 'twilio',
            error: data.message || 'Twilio voice call failed',
          };
      await this.logOutboundMessage({
        phone: input.phone,
        channel: 'VOICE',
        type: 'BOOKING_REMINDER',
        status: result.success ? 'SENT' : 'FAILED',
        provider: result.provider,
        providerMsgId: result.providerMessageId,
        error: result.error,
      });
      return result;
    } catch (error) {
      this.logger.error('Twilio booking voice call failed', error, {
        event: 'notification.voice.failed',
        phone: maskPhoneNumber(input.phone),
      });
      return {
        success: false,
        channel: 'VOICE',
        provider: 'twilio',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  // ============================================
  // WhatsApp (Meta Cloud API)
  // ============================================

  @Trace('Sending a WhatsApp message')
  async sendWhatsApp(dto: SendWhatsAppDto): Promise<ChannelSendResult> {
    const rateLimitKey = RedisKeys.whatsappRateLimit(dto.phone);
    const { allowed, resetIn } = await this.redis.checkRateLimit(
      rateLimitKey,
      5,
      60,
    );

    if (!allowed) {
      throw new BadRequestException({
        code: 'WHATSAPP_RATE_LIMITED',
        message: `Too many WhatsApp requests. Try again in ${resetIn} seconds`,
      });
    }

    const accessToken = this.config.get(ENV.WHATSAPP_ACCESS_TOKEN);
    const phoneNumberId = this.config.get(ENV.WHATSAPP_PHONE_NUMBER_ID);

    if (!accessToken || !phoneNumberId) {
      if (!this.isMockAllowed()) {
        this.logger.error('WhatsApp provider is not configured in production');
        return {
          success: false,
          channel: 'WHATSAPP',
          provider: 'mock',
          error: 'WhatsApp provider is not configured',
        };
      }
      this.logger.info('Mock WhatsApp suppressed (non-production)', {
        event: 'notification.whatsapp.mock',
        channel: 'WHATSAPP',
        type: dto.type,
        templateName: dto.templateName,
        phone: maskPhoneNumber(dto.phone),
      });
      await this.logOutboundMessage({
        phone: dto.phone,
        channel: 'WHATSAPP',
        type: dto.type,
        status: 'SENT',
        provider: 'mock',
      });
      return { success: true, channel: 'WHATSAPP', provider: 'mock' };
    }

    try {
      const response = await this.fetchWithLogging(
        'meta-whatsapp',
        `https://graph.facebook.com/v18.0/${phoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: dto.phone,
            type: 'template',
            template: {
              name: dto.templateName,
              language: { code: 'en' },
              components: [
                {
                  type: 'body',
                  parameters: dto.params.map((p) => ({
                    type: 'text',
                    text: p,
                  })),
                },
              ],
            },
          }),
        },
      );

      const data = await response.json();

      if (response.ok) {
        await this.logOutboundMessage({
          phone: dto.phone,
          channel: 'WHATSAPP',
          type: dto.type,
          status: 'SENT',
          provider: 'meta',
          providerMsgId: data.messages?.[0]?.id,
        });
        return {
          success: true,
          channel: 'WHATSAPP',
          provider: 'meta',
          providerMessageId: data.messages?.[0]?.id,
        };
      }

      await this.logOutboundMessage({
        phone: dto.phone,
        channel: 'WHATSAPP',
        type: dto.type,
        status: 'FAILED',
        provider: 'meta',
        error: data.error?.message || 'WhatsApp API error',
      });
      return {
        success: false,
        channel: 'WHATSAPP',
        provider: 'meta',
        error: data.error?.message || 'WhatsApp API error',
      };
    } catch (error) {
      this.logger.error('WhatsApp failed', error, {
        event: 'notification.whatsapp.failed',
        provider: 'meta',
        phone: maskPhoneNumber(dto.phone),
      });
      await this.logOutboundMessage({
        phone: dto.phone,
        channel: 'WHATSAPP',
        type: dto.type,
        status: 'FAILED',
        provider: 'meta',
        error: error instanceof Error ? error.message : String(error),
      });
      return {
        success: false,
        channel: 'WHATSAPP',
        provider: 'meta',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  // ============================================
  // Push Notifications (Expo / FCM)
  // ============================================

  @Trace('Sending a push notification to the user devices')
  async sendPush(dto: SendPushDto): Promise<ChannelSendResult> {
    const tokens = await this.prisma.pushToken.findMany({
      where: { userId: dto.userId, isActive: true },
    });

    if (tokens.length === 0) {
      this.logger.warn(`No active push tokens for user ${dto.userId}`);
      return {
        success: false,
        channel: 'PUSH',
        error: 'No active push tokens found',
      };
    }

    const expoAccessToken = this.config.get(ENV.EXPO_ACCESS_TOKEN);

    if (!expoAccessToken) {
      if (!this.isMockAllowed()) {
        this.logger.error('Push provider is not configured in production');
        return {
          success: false,
          channel: 'PUSH',
          provider: 'mock',
          error: 'Push provider is not configured',
        };
      }
      this.logger.info('Mock push suppressed (non-production)', {
        event: 'notification.push.mock',
        channel: 'PUSH',
        userId: dto.userId,
        deviceCount: tokens.length,
      });
      await this.logOutboundMessage({
        userId: dto.userId,
        channel: 'PUSH',
        type: 'BOOKING',
        status: 'SENT',
        provider: 'mock',
      });
      return { success: true, channel: 'PUSH', provider: 'mock' };
    }

    const messages = tokens.map((t) => ({
      to: t.token,
      title: dto.title,
      body: dto.body,
      data: dto.data || {},
    }));

    try {
      const response = await this.fetchWithLogging(
        'expo',
        'https://exp.host/--/api/v2/push/send',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${expoAccessToken}`,
          },
          body: JSON.stringify(messages),
        },
      );

      const payload = await response.json();
      const tickets: any[] = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
        ? payload.data
        : [];

      const hasErrors =
        !response.ok || tickets.some((m: any) => m?.status === 'error');

      if (hasErrors) {
        const errors =
          tickets
            .filter((m: any) => m?.status === 'error')
            .map((m: any) => m?.message || m?.details?.error || 'Push error')
            .join(', ') ||
          payload?.errors?.[0]?.message ||
          `HTTP ${response.status}`;
        await this.logOutboundMessage({
          userId: dto.userId,
          channel: 'PUSH',
          type: 'BOOKING',
          status: 'FAILED',
          provider: 'expo',
          error: errors,
        });
        return {
          success: false,
          channel: 'PUSH',
          provider: 'expo',
          error: errors,
        };
      }

      await this.logOutboundMessage({
        userId: dto.userId,
        channel: 'PUSH',
        type: 'BOOKING',
        status: 'SENT',
        provider: 'expo',
      });
      return { success: true, channel: 'PUSH', provider: 'expo' };
    } catch (error) {
      this.logger.error('Expo push failed', error, {
        event: 'notification.push.failed',
        provider: 'expo',
        userId: dto.userId,
      });
      return {
        success: false,
        channel: 'PUSH',
        provider: 'expo',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  // ============================================
  // Helper: Log outbound message
  // ============================================

  private async logOutboundMessage(data: {
    userId?: string;
    phone?: string;
    channel: string;
    type: string;
    status: string;
    provider?: string;
    providerMsgId?: string;
    error?: string;
  }) {
    try {
      await this.prisma.outboundMessage.create({
        data: {
          userId: data.userId,
          phone: data.phone,
          channel: data.channel,
          type: data.type,
          status: data.status,
          provider: data.provider,
          providerMsgId: data.providerMsgId,
          error: data.error,
        },
      });
    } catch (error) {
      this.logger.error('Failed to log outbound message', error, {
        event: 'notification.outbound.persist.failed',
        channel: data.channel,
        type: data.type,
        provider: data.provider,
      });
      // Never throw - logging failure must not break notification flow
    }
  }

  /**
   * Wraps outbound HTTP with provider, status and latency logging. Request and
   * response bodies are never logged, so tokens and message text stay private.
   */
  private async fetchWithLogging(
    provider: string,
    url: string,
    init: RequestInit,
  ): Promise<Response> {
    return loggedFetch({
      provider,
      operation: 'delivery',
      url,
      init,
      logger: this.logger,
      context: NotificationChannelService.name,
    });
  }
}
