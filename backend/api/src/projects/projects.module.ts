import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import {
  PortfolioController,
  ProjectsController,
} from './projects.controller.js';
import { ProjectsService } from './projects.service.js';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [ProjectsController, PortfolioController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}