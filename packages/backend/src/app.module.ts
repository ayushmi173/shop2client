import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ENV, validateEnv } from './config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';

// Core modules
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma';
import { RedisModule } from './redis';
import { UploadsModule } from './uploads/uploads.module';

// Feature modules
import { AuthModule } from './auth';
import { WorkersModule } from './workers';
import { ProfessionsModule } from './professions';
import { ServiceRequestsModule } from './service-requests';
import { VoiceCallsModule } from './voice-calls';
import { ReviewsModule } from './reviews';
import { FavoritesModule } from './favorites';
import { AdminModule } from './admin';
import { NotificationsModule } from './notifications';
import { MessagesModule } from './messages';
import { SubscriptionModule } from './subscription';
import { NotificationPreferencesModule } from './notification-preferences/notification-preferences.module';
import { PushTokensModule } from './push-tokens/push-tokens.module';
import { AiModule } from './ai';
import { RecurringModule } from './recurring';

// Common
import { JwtAuthGuard, RolesGuard } from './common/guards';
import { GlobalExceptionFilter } from './common/filters';
import { LoggingInterceptor } from './common/interceptors';
import { RequestContextMiddleware } from './common/middleware';
import { LoggerModule } from './common/logger';

function resolveNodeEnv(): string {
  // Indexed access is `string | undefined`; keep it in a local so TypeScript
  // can narrow the value instead of re-reading the index signature.
  const fromProcessEnv = process.env[ENV.NODE_ENV];
  if (fromProcessEnv) return fromProcessEnv;
  for (const envFile of [
    '.env.local',
    '.env',
    '../../.env.local',
    '../../.env',
  ]) {
    const fullPath = path.resolve(process.cwd(), envFile);
    if (!fs.existsSync(fullPath)) continue;
    const parsed = dotenv.parse(fs.readFileSync(fullPath));
    if (parsed[ENV.NODE_ENV]) return parsed[ENV.NODE_ENV];
  }
  return 'development';
}

const nodeEnv = resolveNodeEnv();

@Module({
  imports: [
    // Configuration (mirrors Next.js env precedence by NODE_ENV)
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        `.env.${nodeEnv}.local`,
        `.env.${nodeEnv}`,
        `../../.env.${nodeEnv}.local`,
        `../../.env.${nodeEnv}`,
        '.env.local',
        '.env',
        '../../.env.local',
        '../../.env',
      ],
      validate: validateEnv,
    }),

    // Rate limiting
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 1 minute
        limit: 100, // 100 requests per minute
      },
    ]),

    // Core modules
    LoggerModule,
    PrismaModule,
    RedisModule,
    UploadsModule,

    // Feature modules
    AuthModule,
    WorkersModule,
    ProfessionsModule,
    ServiceRequestsModule,
    VoiceCallsModule,
    ReviewsModule,
    FavoritesModule,
    NotificationsModule,
    MessagesModule,
    SubscriptionModule,
    PushTokensModule,
    AiModule,
    NotificationPreferencesModule,
    AdminModule,
    RecurringModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Global exception filter
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    // Global JWT auth guard
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    // Global roles guard
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    // Global rate limiting
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    // Request logging for every API call
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestContextMiddleware).forRoutes('*');
  }
}
