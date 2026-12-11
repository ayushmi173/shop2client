import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { Logger, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { json, urlencoded, static as expressStatic } from 'express';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
    logger: ['error', 'warn', 'log', 'debug', 'verbose'],
  });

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
  if (!existsSync(uploadsRoot)) {
    mkdirSync(uploadsRoot, { recursive: true });
  }
  app.use(
    '/uploads',
    expressStatic(uploadsRoot, {
      fallthrough: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    }),
  );

  // CORS - must be before helmet
  // Allow all origins in development for mobile app testing; restrict in production.
  const isProduction = configService.get('NODE_ENV') === 'production';
  const configuredOrigins = [
    configService.get<string>('FRONTEND_URL') ||
      configService.get<string>('UI_URL'),
    ...(configService.get<string>('OAUTH_ALLOWED_ORIGINS', '') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  ].filter(Boolean) as string[];

  app.enableCors({
    origin:
      isProduction && configuredOrigins.length > 0 ? configuredOrigins : true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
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

  // Swagger API documentation
  if (configService.get('NODE_ENV') !== 'production') {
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
  const port = configService.get('BACKEND_PORT', 3001);
  await app.listen(port);

  logger.log(`🚀 MistriPe API running on http://localhost:${port}`);
  logger.log(`📚 API Documentation: http://localhost:${port}/api/docs`);
  logger.log(`🌍 Environment: ${configService.get('NODE_ENV', 'development')}`);
}

// Last-resort logging so a crash or stray rejection is never silent.
process.on('unhandledRejection', (reason) => {
  const logger = new Logger('Process');
  logger.error(
    `Unhandled promise rejection: ${
      reason instanceof Error ? reason.message : String(reason)
    }`,
    reason instanceof Error ? reason.stack : undefined,
  );
});

process.on('uncaughtException', (error) => {
  const logger = new Logger('Process');
  logger.error(`Uncaught exception: ${error.message}`, error.stack);
});

bootstrap().catch((error) => {
  const logger = new Logger('Bootstrap');
  logger.error(
    `Failed to start application: ${
      error instanceof Error ? error.message : String(error)
    }`,
    error instanceof Error ? error.stack : undefined,
  );
  process.exit(1);
});
