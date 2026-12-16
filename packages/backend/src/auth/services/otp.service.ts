import {
  Injectable,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ENV } from '../../config';
import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import { PrismaService } from '../../prisma';
import { RedisKeys, RedisService } from '../../redis';
import { ErrorCodes, resolveAppSecret } from '../../common';
import { NotificationChannelService } from '../../notifications';
import { createLogger } from '../../common/logger/app-logger';
import { maskPhoneNumber } from '../../common/logger/log-redact';
import { Trace } from '../../common/logger/trace.decorator';

@Injectable()
export class OtpService {
  private readonly logger = createLogger(OtpService.name);
  private readonly otpExpiry: number;
  private readonly maxAttempts: number;

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private config: ConfigService,
    private notificationChannel: NotificationChannelService,
  ) {
    const expiry = Number(this.config.get(ENV.OTP_EXPIRY_MINUTES, 5));
    const attempts = Number(this.config.get(ENV.OTP_MAX_ATTEMPTS, 3));
    this.otpExpiry = Number.isFinite(expiry) && expiry > 0 ? expiry : 5;
    this.maxAttempts =
      Number.isFinite(attempts) && attempts > 0 ? Math.floor(attempts) : 3;
  }

  /**
   * Generate a cryptographically random 6-digit OTP
   */
  private generateOtp(): string {
    return String(randomInt(100000, 1000000));
  }

  /**
   * Only an HMAC of the code is persisted, so a database leak does not hand
   * out live login codes. Keyed with the same secret material as password
   * encryption (see AuthService.getPasswordEncryptionKey).
   */
  private hashOtp(otp: string): string {
    const rawKey = resolveAppSecret(this.config);
    if (!rawKey) {
      if (this.config.get<string>(ENV.NODE_ENV) === 'production') {
        throw new Error('JWT_SECRET_KEY must be set in production');
      }
    }
    return createHmac('sha256', rawKey ?? 'mistripe-otp-dev-key')
      .update(otp)
      .digest('hex');
  }

  private otpMatches(candidate: string, storedHash: string): boolean {
    const candidateHash = Buffer.from(this.hashOtp(candidate), 'hex');
    const stored = Buffer.from(storedHash, 'hex');
    return (
      candidateHash.length === stored.length &&
      timingSafeEqual(candidateHash, stored)
    );
  }

  /**
   * Send OTP to phone number
   */
  @Trace('Sending a login OTP to a phone number')
  async sendOtp(
    phone: string,
    channel: 'sms' | 'whatsapp' = 'sms',
  ): Promise<{ expiresIn: number; otp?: string }> {
    // Check rate limit
    const rateLimitKey = RedisKeys.otpRateLimit(phone);
    const { allowed, resetIn } = await this.redis.checkRateLimit(
      rateLimitKey,
      3, // Max 3 OTP requests per minute
      60,
    );

    if (!allowed) {
      throw new BadRequestException({
        code: ErrorCodes.RATE_LIMITED,
        message: `Too many OTP requests. Try again in ${resetIn} seconds`,
      });
    }

    // Generate OTP
    const otp = this.generateOtp();
    const expiresAt = new Date(Date.now() + this.otpExpiry * 60 * 1000);

    // Store OTP in database. Only the most recently requested code may be
    // valid, so any earlier unused code for this number is invalidated in the
    // same transaction. Without this a resend could leave two live codes and
    // verifyOtp (which reads the latest row) could reject the one shown to the
    // user if the two requests race.
    await this.prisma.$transaction([
      this.prisma.otpVerification.deleteMany({
        where: { phone, verified: false },
      }),
      this.prisma.otpVerification.create({
        data: {
          phone,
          otpHash: this.hashOtp(otp),
          expiresAt,
        },
      }),
    ]);

    // Send OTP via specified channel. If the provider rejected the message we
    // must not tell the user an OTP was sent (production mock fallbacks return a
    // failure result rather than throwing).
    const delivery =
      channel === 'whatsapp'
        ? await this.notificationChannel.sendWhatsApp({
            phone,
            templateName: this.config.get(
              ENV.WHATSAPP_TEMPLATE_OTP,
              'otp_code',
            ),
            params: [otp, String(this.otpExpiry)],
            type: 'OTP',
          })
        : await this.notificationChannel.sendSms({
            phone,
            message: `Your MistriPe OTP is: ${otp}. Valid for ${this.otpExpiry} minutes.`,
            type: 'OTP',
          });

    if (!delivery.success) {
      this.logger.error('OTP delivery failed', {
        event: 'auth.otp.delivery.failed',
        channel,
        phone: maskPhoneNumber(phone),
        reason: delivery.error ?? 'unknown error',
      });
      throw new ServiceUnavailableException(
        'We could not send the verification code. Please try again in a moment.',
      );
    }

    const response: { expiresIn: number; otp?: string } = {
      expiresIn: this.otpExpiry * 60,
    };

    // Return OTP in the response for local testing only. This is gated on
    // NODE_ENV !== 'production' first, so no combination of mock flags can
    // ever expose a live code in production.
    const isProduction = this.config.get(ENV.NODE_ENV) === 'production';
    if (
      !isProduction &&
      (this.config.get(ENV.ALLOW_MOCK_NOTIFICATIONS) === 'true' ||
        this.config.get(ENV.NODE_ENV) === 'development' ||
        this.config.get(ENV.SMS_PROVIDER) === 'mock')
    ) {
      response.otp = otp;
      // The OTP is returned in the response for local testing, but it must
      // never be written to logs.
      this.logger.warn('OTP exposed in API response (non-production)', {
        event: 'auth.otp.exposed',
        channel,
        phone: maskPhoneNumber(phone),
      });
    }

    return response;
  }

  /**
   * Verify OTP
   */
  @Trace('Checking the OTP of a phone number')
  async verifyOtp(phone: string, otp: string): Promise<boolean> {
    // Find the latest OTP for this phone
    const otpRecord = await this.prisma.otpVerification.findFirst({
      where: {
        phone,
        verified: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord) {
      throw new BadRequestException({
        code: ErrorCodes.OTP_EXPIRED,
        message: 'OTP expired or not found. Please request a new OTP.',
      });
    }

    // Atomically increment attempts while still below maxAttempts so
    // concurrent brute-force requests cannot bypass the retry cap.
    const attemptUpdate = await this.prisma.otpVerification.updateMany({
      where: {
        id: otpRecord.id,
        verified: false,
        attempts: { lt: this.maxAttempts },
      },
      data: { attempts: { increment: 1 } },
    });

    if (attemptUpdate.count === 0) {
      throw new BadRequestException({
        code: ErrorCodes.OTP_MAX_ATTEMPTS,
        message: 'Maximum attempts exceeded. Please request a new OTP.',
      });
    }

    // Verify OTP (constant-time comparison against the stored HMAC)
    if (!this.otpMatches(otp, otpRecord.otpHash)) {
      const remainingAttempts = Math.max(
        0,
        this.maxAttempts - otpRecord.attempts - 1,
      );
      throw new BadRequestException({
        code: ErrorCodes.OTP_INVALID,
        message: `Invalid OTP. ${remainingAttempts} attempts remaining.`,
      });
    }

    // Atomically mark as verified so concurrent requests cannot reuse the same OTP.
    const claimed = await this.prisma.otpVerification.updateMany({
      where: { id: otpRecord.id, verified: false },
      data: { verified: true },
    });
    if (claimed.count === 0) {
      throw new BadRequestException({
        code: ErrorCodes.OTP_EXPIRED,
        message: 'OTP already used. Please request a new OTP.',
      });
    }

    // Cleanup old OTPs for this phone
    await this.prisma.otpVerification.deleteMany({
      where: {
        phone,
        id: { not: otpRecord.id },
      },
    });

    return true;
  }
}
