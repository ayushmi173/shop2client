import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma';
import { RedisService } from '../../redis';
import { ErrorCodes } from '../../common';
import { NotificationChannelService } from '../../notifications';
import { createLogger } from '../../common/logger/app-logger';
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
    this.otpExpiry = this.config.get('OTP_EXPIRY_MINUTES', 5);
    this.maxAttempts = this.config.get('OTP_MAX_ATTEMPTS', 3);
  }

  /**
   * Generate a 6-digit OTP
   */
  private generateOtp(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Send OTP to phone number
   */
  @Trace()
  async sendOtp(phone: string, channel: 'sms' | 'whatsapp' = 'sms'): Promise<{ expiresIn: number; otp?: string }> {
    // Check rate limit
    const rateLimitKey = `otp:ratelimit:${phone}`;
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
          otp,
          expiresAt,
        },
      }),
    ]);

    // Send OTP via specified channel
    if (channel === 'whatsapp') {
      await this.notificationChannel.sendWhatsApp({
        phone,
        templateName: this.config.get('WHATSAPP_TEMPLATE_OTP', 'otp_code'),
        params: [otp, String(this.otpExpiry)],
        type: 'OTP',
      });
    } else {
      await this.notificationChannel.sendSms({
        phone,
        message: `Your MistriPe OTP is: ${otp}. Valid for ${this.otpExpiry} minutes.`,
        type: 'OTP',
      });
    }

    const response: { expiresIn: number; otp?: string } = {
      expiresIn: this.otpExpiry * 60,
    };

    // Return OTP in development mode or mock provider for testing
    if (this.config.get('NODE_ENV') === 'development' || this.config.get('SMS_PROVIDER') === 'mock') {
      response.otp = otp;
      this.logger.debug(`OTP for ${phone} (${channel}): ${otp}`);
    }

    return response;
  }

  /**
   * Verify OTP
   */
  @Trace()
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

    // Check max attempts
    if (otpRecord.attempts >= this.maxAttempts) {
      throw new BadRequestException({
        code: ErrorCodes.OTP_MAX_ATTEMPTS,
        message: 'Maximum attempts exceeded. Please request a new OTP.',
      });
    }

    // Increment attempts
    await this.prisma.otpVerification.update({
      where: { id: otpRecord.id },
      data: { attempts: { increment: 1 } },
    });

    // Verify OTP
    if (otpRecord.otp !== otp) {
      const remainingAttempts = this.maxAttempts - otpRecord.attempts - 1;
      throw new BadRequestException({
        code: ErrorCodes.OTP_INVALID,
        message: `Invalid OTP. ${remainingAttempts} attempts remaining.`,
      });
    }

    // Mark as verified
    await this.prisma.otpVerification.update({
      where: { id: otpRecord.id },
      data: { verified: true },
    });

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
