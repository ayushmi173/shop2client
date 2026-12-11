import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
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
import { ReviewsModule } from './reviews';
import { FavoritesModule } from './favorites';
import { AdminModule } from './admin';
import { NotificationsModule } from './notifications';
import { MessagesModule } from './messages';
import { SubscriptionModule } from './subscription';
import { NotificationPreferencesModule } from './notification-preferences/notification-preferences.module';
import { PushTokensModule } from './push-tokens/push-tokens.module';
import { AiModule } from './ai';

// Common
import { JwtAuthGuard, RolesGuard } from './common/guards';
import { GlobalExceptionFilter } from './common/filters';
import { LoggingInterceptor } from './common/interceptors';
import { RequestContextMiddleware } from './common/middleware';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env', '../../.env'],
    }),

    // Rate limiting
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 1 minute
        limit: 100, // 100 requests per minute
      },
    ]),

    // Core modules
    PrismaModule,
    RedisModule,
    UploadsModule,

    // Feature modules
    AuthModule,
    WorkersModule,
    ProfessionsModule,
    ServiceRequestsModule,
    ReviewsModule,
    FavoritesModule,
    NotificationsModule,
    MessagesModule,
    SubscriptionModule,
    PushTokensModule,
    AiModule,
    NotificationPreferencesModule,
    AdminModule,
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
