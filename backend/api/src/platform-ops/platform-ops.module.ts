import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PlatformOpsController } from './platform-ops.controller.js';
import { PlatformOpsService } from './platform-ops.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [PlatformOpsController],
  providers: [PlatformOpsService],
  exports: [PlatformOpsService],
})
export class PlatformOpsModule {}