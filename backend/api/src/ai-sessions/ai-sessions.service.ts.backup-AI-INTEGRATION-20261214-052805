import { Injectable, NotFoundException } from '@nestjs/common';
import { AiMessageRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  AppendAiMessageDto,
  CreateAiConversationDto,
} from './dto/ai-sessions.dto.js';

@Injectable()
export class AiSessionsService {
  constructor(private readonly prisma: PrismaService) {}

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
    return this.prisma.$transaction(async (tx) => {
      const conversation = await tx.aiConversation.findFirst({
        where: { id: conversationId, userId },
        select: { id: true },
      });

      if (!conversation) {
        throw new NotFoundException('AI conversation not found.');
      }

      const message = await tx.aiMessage.create({
        data: {
          conversationId,
          role: AiMessageRole.USER,
          content: dto.content.trim(),
        },
      });

      await tx.aiConversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });

      return message;
    });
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
        },
        _count: { id: true },
      }),
    ]);

    return {
      totalRequests: totals._count.id,
      totalInputTokens: totals._sum.inputTokens ?? 0,
      totalOutputTokens: totals._sum.outputTokens ?? 0,
      totalDurationMs: totals._sum.durationMs ?? 0,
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