import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GlobalRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AiInferenceService } from './ai-inference.service.js';
import {
  RagDocumentUpsertDto,
  RagFeedbackDto,
  RagSearchDto,
} from './dto/rag.dto.js';

@ApiTags('AI Retrieval-Augmented Generation (RAG)')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'ai/rag', version: '1' })
export class RagController {
  constructor(private readonly inference: AiInferenceService) {}

  @Post('documents')
  @ApiOperation({ summary: 'Index a document for the authenticated user' })
  upsertDocument(@Req() req: any, @Body() dto: RagDocumentUpsertDto) {
    return this.inference.upsertRagDocument(req.user.id, dto);
  }

  @Delete('documents/:sourceType/:sourceId')
  @ApiOperation({ summary: 'Delete an indexed document belonging to the authenticated user' })
  deleteDocument(
    @Req() req: any,
    @Param('sourceType') sourceType: string,
    @Param('sourceId') sourceId: string,
  ) {
    return this.inference.deleteRagDocument(req.user.id, sourceType, sourceId);
  }

  @Post('search')
  @ApiOperation({ summary: 'Search the authenticated user knowledge base' })
  search(@Req() req: any, @Body() dto: RagSearchDto) {
    return this.inference.searchRag(req.user.id, dto);
  }

  @Post('answer')
  @ApiOperation({ summary: 'Generate a grounded answer from the authenticated user knowledge base' })
  answer(@Req() req: any, @Body() dto: RagSearchDto) {
    return this.inference.answerRag(req.user.id, dto);
  }

  @Post('feedback')
  @ApiOperation({ summary: 'Submit feedback for an authenticated user RAG response' })
  feedback(@Req() req: any, @Body() dto: RagFeedbackDto) {
    return this.inference.submitRagFeedback(req.user.id, dto);
  }

  @Get('metrics')
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get aggregate RAG quality metrics (Super Admin)' })
  metrics(@Req() req: any) {
    return this.inference.getRagMetrics(req.user.id);
  }
}