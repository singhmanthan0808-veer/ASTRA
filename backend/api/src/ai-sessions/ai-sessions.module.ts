import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AiSessionsController } from './ai-sessions.controller.js';
import { RagController } from './rag.controller.js';
import { AiSessionsService } from './ai-sessions.service.js';
import { AiInferenceService } from './ai-inference.service.js';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AiSessionsController, RagController],
  providers: [AiSessionsService, AiInferenceService],
  exports: [AiSessionsService],
})
export class AiSessionsModule {}