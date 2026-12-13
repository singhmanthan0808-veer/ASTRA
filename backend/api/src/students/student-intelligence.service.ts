import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class StudentIntelligenceService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyIntelligence(userId: string) {
    const intelligence = await this.prisma.studentIntelligence.findUnique({
      where: { userId },
      select: {
        id: true,
        userId: true,
        diagnosticSummary: true,
        strengths: true,
        weaknesses: true,
        learningGaps: true,
        behaviorPatterns: true,
        disengagementScore: true,
        lastAnalyzedAt: true,
        reports: {
          orderBy: {
            generatedAt: 'desc',
          },
          take: 10,
          select: {
            id: true,
            attemptId: true,
            summary: true,
            recommendations: true,
            generatedAt: true,
          },
        },
      },
    });

    if (!intelligence) {
      return {
        available: false,
        analysis: null,
        message: 'No student intelligence analysis is available yet.',
      };
    }

    return {
      available: true,
      analysis: intelligence,
    };
  }
}
