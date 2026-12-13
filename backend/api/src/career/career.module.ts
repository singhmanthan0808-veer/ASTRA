import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { CareerController } from './career.controller.js';
import { CareerService } from './career.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [CareerController],
  providers: [CareerService],
  exports: [CareerService],
})
export class CareerModule {}