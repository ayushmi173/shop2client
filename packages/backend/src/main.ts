import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { ENV } from './config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import helmet from 'helmet';
import { json, urlencoded, static as expressStatic } from 'express';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { AppModule } from './app.module';
import { createLogger, createNestLogger, logCore } from './common/logger';

async function bootstrap() {
  const logger = createLogger('Bootstrap');

  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
    // Route Nest's own framework logs through the same structured output.
    logger: createNestLogger(),
  });

  // ConfigModule has loaded the env files by now, so pick up LOG_* overrides.
  logCore.refresh();

  // Worker registration sends the selfie and Aadhaar images inline as base64
  // data URLs, which is far beyond the default 100kb body limit.
  // TODO: lower this once uploads go through a file endpoint instead.
  // `verify` keeps the exact bytes so Razorpay webhook signatures can be
  // validated against the raw payload instead of a re-serialized object.
  app.use(
    json({
      limit: '200mb',
      verify: (req, _res, buf) => {
        (req as typeof req & { rawBody?: Buffer }).rawBody = Buffer.from(buf);
      },
    }),
  );
  app.use(urlencoded({ extended: true, limit: '200mb' }));

  const configService = app.get(ConfigService);

  const uploadsRoot = join(process.cwd(), 'uploads');
  const publicAvatarsDir = join(uploadsRoot, 'avatars');
  if (!existsSync(publicAvatarsDir)) {
    mkdirSync(publicAvatarsDir, { recursive: true });
  }
  app.use(
    '/uploads/avatars',
    expressStatic(publicAvatarsDir, {
      fallthrough: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    }),
  );

  // CORS - must be before helmet
  // Allow all origins in development for mobile app testing; restrict in production.
  const isProduction = configService.get(ENV.NODE_ENV) === 'production';
  const configuredOrigins = [
    configService.get<string>(ENV.FRONTEND_URL),
    ...(configService.get<string>(ENV.OAUTH_ALLOWED_ORIGINS, '') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  ].filter(Boolean) as string[];

  app.enableCors({
    origin: isProduction
      ? configuredOrigins.length > 0
        ? configuredOrigins
        : false
      : true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'X-Request-Id',
      'X-Correlation-Id',
    ],
    exposedHeaders: ['X-Request-Id', 'X-Correlation-Id'],
  });

  // Security - configured to work with CORS
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    }),
  );

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger API documentation (disabled in production unless SWAGGER_ACCESS_KEY is set)
  const swaggerKey = configService.get<string>(ENV.SWAGGER_ACCESS_KEY)?.trim();
  const isProd = configService.get(ENV.NODE_ENV) === 'production';

  if (!isProd || swaggerKey) {
    if (swaggerKey) {
      app.use('/api/docs', (req: any, res: any, next: () => void) => {
        const provided = String(
          req.headers['x-swagger-key'] ||
            req.headers['x-api-key'] ||
            req.query?.key ||
            '',
        );
        const a = Buffer.from(provided);
        const b = Buffer.from(swaggerKey);
        if (a.length !== b.length || !timingSafeEqual(a, b)) {
          res.status(401).json({
            success: false,
            error: {
              code: 'UNAUTHORIZED',
              message: 'Valid SWAGGER_ACCESS_KEY is required',
            },
          });
          return;
        }
        next();
      });
    }

    const swaggerConfig = new DocumentBuilder()
      .setTitle('MistriPe API')
      .setDescription('Smart Contact Dictionary & Service Marketplace API')
      .setVersion('1.0')
      .addBearerAuth()
      .addTag('auth', 'Authentication endpoints')
      .addTag('workers', 'Worker discovery and management')
      .addTag('professions', 'Profession categories')
      .addTag('service-requests', 'Service request lifecycle')
      .addTag('reviews', 'Reviews and ratings')
      .addTag('favorites', 'User favorites')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });

    logger.log(`Swagger documentation available at /api/docs`);
  }

  // Start server
  const port = configService.get(ENV.BACKEND_PORT, 3001);
  await app.listen(port);

  const logging = logCore.getConfig();
  logger.log(`🚀 MistriPe API running on http://localhost:${port}`, {
    event: 'app.started',
    port,
    environment: logging.environment,
    version: logging.version,
    logLevel: logging.level,
    logFormat: logging.format,
    slowRequestMs: logging.slowRequestMs,
    slowQueryMs: logging.slowQueryMs,
  });
  logger.log(`📚 API Documentation: http://localhost:${port}/api/docs`);
  logger.log(
    `🌍 Environment: ${configService.get(ENV.NODE_ENV, 'development')}`,
  );
}

// Last-resort logging so a crash or stray rejection is never silent.
process.on('unhandledRejection', (reason) => {
  const logger = createLogger('Process');
  if (reason instanceof Error) {
    logger.fatal(
      'Unhandled promise rejection',
      {
        event: 'process.unhandledRejection',
      },
      reason,
    );
    return;
  }
  logger.fatal('Unhandled promise rejection', {
    event: 'process.unhandledRejection',
    reason: String(reason),
  });
});

process.on('uncaughtException', (error) => {
  const logger = createLogger('Process');
  logger.fatal(
    'Uncaught exception',
    {
      event: 'process.uncaughtException',
    },
    error,
  );
});

bootstrap().catch((error) => {
  const logger = createLogger('Bootstrap');
  logger.fatal(
    'Failed to start application',
    {
      event: 'app.start.failed',
    },
    error,
  );
  // Ensure the record is flushed before the process exits.
  process.exitCode = 1;
  setTimeout(() => process.exit(1), 50);
});
