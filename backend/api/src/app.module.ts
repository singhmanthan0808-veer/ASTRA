import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { AiSessionsModule } from './ai-sessions/ai-sessions.module.js';
import { CoursesModule } from './courses/courses.module.js';
import { AssessmentsModule } from './assessments/assessments.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { UsersModule } from './users/users.module.js';
import { StudentsModule } from './students/students.module.js';
import { DiagnosticSurveysModule } from './diagnostic-surveys/diagnostic-surveys.module.js';
import { validateEnvironment } from './config/env.validation.js';
import { ApiExceptionFilter } from './common/filters/api-exception.filter.js';
import { ApiResponseInterceptor } from './common/interceptors/api-response.interceptor.js';

import { CareerModule } from './career/career.module.js';
import { PlatformOpsModule } from './platform-ops/platform-ops.module.js';
@Module({
  imports: [
    CareerModule,
    PlatformOpsModule,
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validate: validateEnvironment,
      cache: true,
    }),
    PrismaModule,
    AuthModule,
    ProjectsModule,
    AiSessionsModule,
    DashboardModule,
    CoursesModule,
    AssessmentsModule,
    UsersModule,
    StudentsModule,
    DiagnosticSurveysModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: ApiExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ApiResponseInterceptor,
    },
  ],
})
export class AppModule {}