import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GlobalRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AiSessionsService } from './ai-sessions.service.js';
import {
  AppendAiMessageDto,
  CreateAiConversationDto,
} from './dto/ai-sessions.dto.js';

@ApiTags('AI Conversations & Usage (M07)')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'ai', version: '1' })
export class AiSessionsController {
  constructor(private readonly aiSessionsService: AiSessionsService) {}

  @Get('conversations')
  @ApiOperation({ summary: 'List the authenticated student AI study conversations' })
  listConversations(@Req() req: any) {
    return this.aiSessionsService.listConversations(req.user.id);
  }

  @Post('conversations')
  @ApiOperation({ summary: 'Start a new AI study conversation' })
  createConversation(@Req() req: any, @Body() dto: CreateAiConversationDto) {
    return this.aiSessionsService.createConversation(req.user.id, dto);
  }

  @Get('conversations/:conversationId')
  @ApiOperation({ summary: 'Get a conversation and its message history' })
  getConversation(
    @Req() req: any,
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
  ) {
    return this.aiSessionsService.getConversationById(req.user.id, conversationId);
  }

  @Post('conversations/:conversationId/messages')
  @ApiOperation({ summary: 'Send a user message and receive an AI-generated response' })
  appendMessage(
    @Req() req: any,
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
    @Body() dto: AppendAiMessageDto,
  ) {
    return this.aiSessionsService.appendUserMessage(req.user.id, conversationId, dto);
  }

  @Get('usage/me')
  @ApiOperation({ summary: 'Get the authenticated user AI usage summary' })
  getMyUsage(@Req() req: any) {
    return this.aiSessionsService.getMyUsageSummary(req.user.id);
  }

  @Get('usage/admin')
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get platform-wide AI usage (Super Admin)' })
  getPlatformUsage() {
    return this.aiSessionsService.getPlatformUsageSummary();
  }
}