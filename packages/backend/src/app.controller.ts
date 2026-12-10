import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppService } from './app.service';
import { PrismaService } from './prisma';
import { RedisService } from './redis';
import { Public } from './common/decorators';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  /**
   * Liveness/readiness probe for deployments and uptime monitoring. Reports
   * degraded dependencies without exposing credentials.
   */
  @Public()
  @Get('api/v1/health')
  async health() {
    const checks: Record<string, { ok: boolean; error?: string }> = {};

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = { ok: true };
    } catch (error) {
      checks.database = {
        ok: false,
        error: error instanceof Error ? error.message : 'Database unavailable',
      };
    }

    try {
      const pong = await this.redis.getClient().ping();
      checks.redis = { ok: pong === 'PONG' };
    } catch (error) {
      checks.redis = {
        ok: false,
        error: error instanceof Error ? error.message : 'Redis unavailable',
      };
    }

    checks.razorpay = {
      ok: Boolean(
        this.config.get('RAZORPAY_KEY_ID') &&
          this.config.get('RAZORPAY_KEY_SECRET'),
      ),
    };
    checks.razorpayWebhook = {
      ok: Boolean(this.config.get('RAZORPAY_WEBHOOK_SECRET')),
    };
    checks.razorpayRoute = {
      ok:
        this.config.get('NODE_ENV') !== 'production' ||
        Boolean(this.config.get('RAZORPAY_ROUTE_ACCOUNT_ID')),
    };

    const isProduction = this.config.get('NODE_ENV') === 'production';
    const smsProvider = this.config.get('SMS_PROVIDER', 'mock');
    checks.sms = {
      ok:
        !isProduction ||
        (smsProvider !== 'mock' &&
          Boolean(
            this.config.get('MSG91_AUTH_KEY') ||
              (this.config.get('TWILIO_ACCOUNT_SID') &&
                this.config.get('TWILIO_AUTH_TOKEN') &&
                this.config.get('TWILIO_PHONE_NUMBER')),
          )),
    };
    checks.whatsapp = {
      ok:
        !isProduction ||
        Boolean(
          this.config.get('WHATSAPP_ACCESS_TOKEN') &&
            this.config.get('WHATSAPP_PHONE_NUMBER_ID'),
        ),
    };
    checks.push = {
      ok: !isProduction || Boolean(this.config.get('EXPO_ACCESS_TOKEN')),
    };

    const ok = Object.values(checks).every((check) => check.ok);
    return {
      success: ok,
      status: ok ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      checks,
    };
  }
}
