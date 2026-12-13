import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import {
  AssessmentAttemptsController,
  AssessmentsController,
} from './assessments.controller.js';
import { AssessmentsService } from './assessments.service.js';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AssessmentsController, AssessmentAttemptsController],
  providers: [AssessmentsService],
  exports: [AssessmentsService],
})
export class AssessmentsModule {}