import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ENV } from './config';
import { AppService } from './app.service';
import { PrismaService } from './prisma';
import { RedisService } from './redis';
import { Public } from './common/decorators';
import { logCore } from './common/logger';
import { getRequestContext } from './common/context/request-context';
import { isMockNotificationsMisconfigured } from './notifications/mock-mode';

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
   * Operational diagnostics for debugging a live incident without shell
   * access. Deliberately contains no credentials, connection strings or
   * request payloads.
   */
  @Public()
  @Get('api/v1/diagnostics')
  diagnostics() {
    const context = getRequestContext();
    const config = logCore.getConfig();
    const memory = process.memoryUsage();

    return {
      success: true,
      timestamp: new Date().toISOString(),
      requestId: context?.requestId,
      correlationId: context?.correlationId,
      app: {
        name: config.service,
        version: config.version,
        environment: config.environment,
        nodeVersion: process.version,
        pid: process.pid,
        uptimeSeconds: Math.round(process.uptime()),
      },
      logging: {
        level: config.level,
        format: config.format,
        slowRequestMs: config.slowRequestMs,
        slowQueryMs: config.slowQueryMs,
        logQueries: config.logQueries,
        logQueryParams: config.logQueryParams,
        logHttpRequests: config.logHttpRequests,
      },
      memory: {
        rssMb: Math.round(memory.rss / 1024 / 1024),
        heapUsedMb: Math.round(memory.heapUsed / 1024 / 1024),
        heapTotalMb: Math.round(memory.heapTotal / 1024 / 1024),
      },
    };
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
        this.config.get(ENV.RAZORPAY_KEY_ID) &&
          this.config.get(ENV.RAZORPAY_KEY_SECRET),
      ),
    };
    checks.razorpayWebhook = {
      ok: Boolean(this.config.get(ENV.RAZORPAY_WEBHOOK_SECRET)),
    };
    checks.razorpayRoute = {
      ok:
        this.config.get(ENV.NODE_ENV) !== 'production' ||
        Boolean(this.config.get(ENV.RAZORPAY_ROUTE_ACCOUNT_ID)),
    };

    const isProduction = this.config.get(ENV.NODE_ENV) === 'production';
    const smsProvider = this.config.get(ENV.SMS_PROVIDER, 'mock');
    checks.sms = {
      ok:
        !isProduction ||
        (smsProvider !== 'mock' &&
          Boolean(
            (smsProvider === 'msg91' && this.config.get(ENV.MSG91_AUTHKEY)) ||
              (smsProvider === 'twilio' &&
                this.config.get(ENV.TWILIO_ACCOUNT_SID) &&
                this.config.get(ENV.TWILIO_AUTH_TOKEN) &&
                this.config.get(ENV.TWILIO_PHONE_NUMBER)) ||
              (smsProvider === 'exotel' &&
                this.config.get(ENV.EXOTEL_ACCOUNT_SID) &&
                this.config.get(ENV.EXOTEL_API_KEY) &&
                this.config.get(ENV.EXOTEL_API_SECRET) &&
                (this.config.get(ENV.EXOTEL_SENDER_ID) ||
                  this.config.get(ENV.EXOTEL_VIRTUAL_NUMBER))),
          )),
    };
    checks.whatsapp = {
      ok:
        !isProduction ||
        Boolean(
          this.config.get(ENV.WHATSAPP_ACCESS_TOKEN) &&
            this.config.get(ENV.WHATSAPP_PHONE_NUMBER_ID),
        ),
    };
    checks.push = {
      ok: !isProduction || Boolean(this.config.get(ENV.EXPO_ACCESS_TOKEN)),
    };

    // Mocks are ignored in production, but leaving the flag set is still a
    // misconfiguration: it can mask a provider that later falls back to mock.
    checks.notificationMocks = isMockNotificationsMisconfigured(
      this.config.get(ENV.NODE_ENV),
      this.config.get(ENV.ALLOW_MOCK_NOTIFICATIONS),
    )
      ? {
          ok: false,
          error:
            'ALLOW_MOCK_NOTIFICATIONS must not be set in production; it is ignored',
        }
      : { ok: true };

    const ok = Object.values(checks).every((check) => check.ok);
    return {
      success: ok,
      status: ok ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      checks,
    };
  }
}
