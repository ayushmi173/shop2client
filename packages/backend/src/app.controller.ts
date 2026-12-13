import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppService } from './app.service';
import { PrismaService } from './prisma';
import { RedisService } from './redis';
import { Public } from './common/decorators';
import { logCore } from './common/logger';
import { getRequestContext } from './common/context/request-context';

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
            this.config.get('MSG91_AUTHKEY') ||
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
