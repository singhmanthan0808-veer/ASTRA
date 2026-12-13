import {
  Logger,
  RequestMethod,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');

  // Preserve the existing root health endpoint.
  app.setGlobalPrefix('api', {
    exclude: [
      {
        path: '/',
        method: RequestMethod.GET,
      },
    ],
  });

  // Produces routes such as /api/v1/auth/login.
  app.enableVersioning({
    type: VersioningType.URI,
    prefix: 'v',
  });

  // Use configured origins in production.
  const configuredOrigins = (
    process.env.CORS_ORIGINS ?? ''
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const corsOrigin: boolean | string[] =
    configuredOrigins.length > 0
      ? configuredOrigins
      : process.env.NODE_ENV === 'production'
        ? []
        : true;

  app.enableCors({
    origin: corsOrigin,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
      validationError: {
        target: false,
        value: false,
      },
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('ASTRA API')
    .setDescription(
      'Versioned REST API for ASTRA Web, Mobile and Admin applications.',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      'bearer',
    )
    .addTag('Authentication', 'Registration, login and account security')
    .build();

  const document = SwaggerModule.createDocument(
    app,
    swaggerConfig,
    {
      deepScanRoutes: true,
    },
  );

  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
    },
  });

  app.enableShutdownHooks();

  const port = Number(process.env.PORT ?? 3001);

  await app.listen(port);

  logger.log(`ASTRA API running on http://localhost:${port}`);
  logger.log(`OpenAPI documentation: http://localhost:${port}/docs`);
}

bootstrap().catch((error: unknown) => {
  console.error('ASTRA API bootstrap failed:', error);
  process.exitCode = 1;
});