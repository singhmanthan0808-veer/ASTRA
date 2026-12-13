import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';

import { DiagnosticSurveysController } from './diagnostic-surveys.controller.js';
import { DiagnosticSurveyAttemptsController } from './diagnostic-survey-attempts.controller.js';
import { DiagnosticSurveysService } from './diagnostic-surveys.service.js';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
  ],
  controllers: [
    DiagnosticSurveysController,
    DiagnosticSurveyAttemptsController,
  ],
  providers: [
    DiagnosticSurveysService,
  ],
  exports: [
    DiagnosticSurveysService,
  ],
})
export class DiagnosticSurveysModule {}
