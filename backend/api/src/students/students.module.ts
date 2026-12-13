import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import {
  StudentIntelligenceController,
  StudentProfileController,
} from './students.controller.js';
import { StudentIntelligenceService } from './student-intelligence.service.js';
import { StudentsService } from './students.service.js';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [
    StudentProfileController,
    StudentIntelligenceController,
  ],
  providers: [
    StudentsService,
    StudentIntelligenceService,
  ],
})
export class StudentsModule {}
