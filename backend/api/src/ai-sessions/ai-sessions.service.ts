import { Injectable, NotFoundException } from '@nestjs/common';
import {
  AnalysisStatus,
  AiMessageRole,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  AppendAiMessageDto,
  CreateAiConversationDto,
} from './dto/ai-sessions.dto.js';
import { AiInferenceService, type AiInferenceResult } from './ai-inference.service.js';

@Injectable()
export class AiSessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inference: AiInferenceService,
  ) {}

  async listConversations(userId: string) {
    return this.prisma.aiConversation.findMany({
      where: { userId },
      include: {
        course: { select: { id: true, title: true, slug: true } },
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async createConversation(userId: string, dto: CreateAiConversationDto) {
    if (dto.courseId) {
      const course = await this.prisma.course.findUnique({
        where: { id: dto.courseId },
        select: { id: true },
      });
      if (!course) {
        throw new NotFoundException('Course not found.');
      }
    }

    return this.prisma.aiConversation.create({
      data: {
        userId,
        title: dto.title?.trim() || 'New Study Session',
        courseId: dto.courseId ?? null,
      },
    });
  }

  async getConversationById(userId: string, conversationId: string) {
    const conversation = await this.prisma.aiConversation.findFirst({
      where: { id: conversationId, userId },
      include: {
        course: { select: { id: true, title: true, slug: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!conversation) {
      throw new NotFoundException('AI conversation not found.');
    }

    return conversation;
  }

  async appendUserMessage(
    userId: string,
    conversationId: string,
    dto: AppendAiMessageDto,
  ) {
    const conversation = await this.prisma.aiConversation.findFirst({
      where: { id: conversationId, userId },
      include: {
        course: {
          select: { id: true, title: true, slug: true, description: true, level: true },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundException('AI conversation not found.');
    }

    // Persist the user's message before calling the provider. A downstream outage
    // therefore never silently discards the student's submitted question.
    const userMessage = await this.prisma.aiMessage.create({
      data: {
        conversationId,
        role: AiMessageRole.USER,
        content: dto.content.trim(),
      },
    });

    await this.prisma.aiConversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    const [previousMessages, studentProfile] = await Promise.all([
      this.prisma.aiMessage.findMany({
        where: {
          conversationId,
          id: { not: userMessage.id },
          role: { in: [AiMessageRole.USER, AiMessageRole.ASSISTANT] },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { role: true, content: true },
      }),
      this.prisma.studentProfile.findUnique({
        where: { userId },
        select: {
          educationStage: true,
          academicBranch: true,
          academicYear: true,
          interests: true,
          primaryObjectives: true,
          skillLevel: true,
          preferredPace: true,
        },
      }),
    ]);

    const promptKey = dto.promptKey ?? 'STUDY_BUDDY';
    const history = previousMessages
      .reverse()
      .map((message) => ({
        role: message.role === AiMessageRole.USER ? 'user' as const : 'assistant' as const,
        content: message.content,
      }));

    // The input message is intentionally retained if the downstream call fails.
    const inferenceResult: AiInferenceResult = await this.inference.complete(userId, {
      prompt_key: promptKey,
      user_prompt: dto.content.trim(),
      context: {
        studentProfile,
        course: conversation.course,
      },
      history,
    });

    const usage = inferenceResult.usage;
    const assistantMessage = await this.prisma.$transaction(async (tx) => {
      const assistant = await tx.aiMessage.create({
        data: {
          conversationId,
          role: AiMessageRole.ASSISTANT,
          content: inferenceResult.content,
          modelName: usage.modelName,
          promptVersion: usage.promptVersion,
          inputTokens: usage.inputTokens ?? 0,
          outputTokens: usage.outputTokens ?? 0,
        },
      });

      await tx.aiUsageLog.create({
        data: {
          userId,
          featureCode: inferenceResult.mock ? `${promptKey}_MOCK` : promptKey,
          modelName: usage.modelName,
          promptVersion: usage.promptVersion,
          inputTokens: usage.inputTokens ?? 0,
          outputTokens: usage.outputTokens ?? 0,
          // AiUsageLog.estimatedCost is stored in USD for provider cost reporting.
          estimatedCost:
            usage.estimatedCostUsd === null || usage.estimatedCostUsd === undefined
              ? undefined
              : new Prisma.Decimal(String(usage.estimatedCostUsd)),
          durationMs: usage.durationMs ?? null,
          status: AnalysisStatus.COMPLETED,
        },
      });

      await tx.aiConversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });

      return assistant;
    });

    return {
      userMessage,
      assistantMessage,
      usage: {
        ...usage,
        mock: inferenceResult.mock,
        costCurrency: 'USD',
      },
    };
  }

  async getMyUsageSummary(userId: string) {
    const [logs, totals] = await Promise.all([
      this.prisma.aiUsageLog.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      this.prisma.aiUsageLog.aggregate({
        where: { userId },
        _sum: {
          inputTokens: true,
          outputTokens: true,
          durationMs: true,
          estimatedCost: true,
        },
        _count: { id: true },
      }),
    ]);

    return {
      totalRequests: totals._count.id,
      totalInputTokens: totals._sum.inputTokens ?? 0,
      totalOutputTokens: totals._sum.outputTokens ?? 0,
      totalDurationMs: totals._sum.durationMs ?? 0,
      totalEstimatedCostUsd: Number(totals._sum.estimatedCost ?? 0),
      recentLogs: logs,
    };
  }

  async getPlatformUsageSummary() {
    return this.prisma.aiUsageLog.groupBy({
      by: ['featureCode', 'modelName'],
      _count: { id: true },
      _sum: {
        inputTokens: true,
        outputTokens: true,
        estimatedCost: true,
      },
    });
  }
}