import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateLearningGoalDto, UpdateLearningGoalDto } from './dto/learning-goal.dto.js';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getUnifiedSummary(userId: string) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const [
      user,
      profile,
      intelligence,
      gamification,
      badgeCount,
      enrollments,
      goals,
      todayActivity,
      skillMasteries,
      recentAttempts,
      pendingAssessmentsCount,
      dueRevisionsCount,
      projectSubmissions,
      portfolio,
      professionalProfile,
      resumeCount,
      recommendations,
    ] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, fullName: true, username: true, avatarUrl: true, emailVerifiedAt: true },
      }),
      this.prisma.studentProfile.findUnique({ where: { userId } }),
      this.prisma.studentIntelligence.findUnique({ where: { userId } }),
      this.prisma.userGamification.findUnique({ where: { userId } }),
      this.prisma.userBadge.count({ where: { userId } }),
      this.prisma.enrollment.findMany({
        where: { userId },
        include: {
          course: {
            select: {
              id: true,
              title: true,
              slug: true,
              thumbnailUrl: true,
              level: true,
              category: { select: { name: true, slug: true } },
            },
          },
        },
        orderBy: { enrolledAt: 'desc' },
      }),
      this.prisma.learningGoal.findMany({
        where: { userId },
        orderBy: [{ isCompleted: 'asc' }, { createdAt: 'desc' }],
        take: 10,
      }),
      this.prisma.userDailyActivity.findUnique({
        where: { userId_activityDate: { userId, activityDate: today } },
      }),
      this.prisma.skillMastery.findMany({
        where: { userId },
        orderBy: { masteryScore: 'desc' },
        take: 6,
      }),
      this.prisma.assessmentAttempt.findMany({
        where: { userId, status: 'GRADED' },
        include: {
          assessment: { select: { id: true, title: true, type: true } },
          result: { select: { percentage: true, passed: true, weakTopics: true } },
        },
        orderBy: { submittedAt: 'desc' },
        take: 5,
      }),
      this.prisma.assessmentAttempt.count({
        where: { userId, status: 'IN_PROGRESS' },
      }),      this.prisma.revisionItem.count({
        where: { userId, nextReviewAt: { lte: new Date() } },
      }),
      this.prisma.projectSubmission.findMany({
        where: { userId },
        include: { project: { select: { id: true, title: true, slug: true, difficulty: true } } },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      this.prisma.portfolio.findUnique({ where: { userId } }),
      this.prisma.professionalProfile.findUnique({ where: { userId } }),
      this.prisma.resume.count({ where: { userId } }),
      this.prisma.learningRecommendation.findMany({
        where: { userId, status: 'ACTIVE' },
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        take: 5,
      }),
    ]);

    // Calculate professional profile completeness % (M03 + M10)
    const careerChecks = [
      Boolean(profile?.educationStage),
      Boolean(profile?.interests?.length),
      resumeCount > 0,
      Boolean(professionalProfile?.linkedinUrl),
      Boolean(professionalProfile?.githubUsername),
      Boolean(portfolio?.headline),
    ];
    const careerCompletionPercent = Math.round(
      (careerChecks.filter(Boolean).length / careerChecks.length) * 100,
    );

    const activeEnrollments = enrollments.filter((e) => e.status === 'ACTIVE');
    const completedCoursesCount = enrollments.filter((e) => e.status === 'COMPLETED').length;

    return {
      student: user,
      overview: {
        totalXp: gamification?.totalXp ?? 0,
        level: gamification?.level ?? 1,
        dailyStreak: gamification?.dailyStreak ?? 0,
        weeklyStreak: gamification?.weeklyStreak ?? 0,
        longestStreak: gamification?.longestStreak ?? 0,
        badgesEarned: badgeCount,
        enrolledCoursesCount: enrollments.length,
        completedCoursesCount,
        todayActiveMinutes: todayActivity?.activeMinutes ?? 0,
        todayXpEarned: todayActivity?.xpEarned ?? 0,
      },
      continueLearning: activeEnrollments[0] ?? null,
      enrolledCourses: enrollments,
      goals,
      skills: skillMasteries,
      quizPerformance: recentAttempts,
      upcomingActivities: {
        dueRevisionsCount,
        pendingAssessments: pendingAssessmentsCount,
      },
      projects: projectSubmissions,
      careerReadiness: {
        completionPercent: careerCompletionPercent,
        hasResume: resumeCount > 0,
        hasLinkedIn: Boolean(professionalProfile?.linkedinUrl),
        hasGitHub: Boolean(professionalProfile?.githubUsername),
        hasPortfolio: Boolean(portfolio),
      },
      intelligence: {
        hasCompletedDiagnostic: Boolean(intelligence?.diagnosticSummary),
        strengths: intelligence?.strengths ?? [],
        weaknesses: intelligence?.weaknesses ?? [],
        learningGaps: intelligence?.learningGaps ?? [],
      },
      recommendations,
    };
  }

  async listGoals(userId: string) {
    return this.prisma.learningGoal.findMany({
      where: { userId },
      orderBy: [{ isCompleted: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createGoal(userId: string, dto: CreateLearningGoalDto) {
    return this.prisma.learningGoal.create({
      data: {
        userId,
        title: dto.title,
        targetMinutes: dto.targetMinutes ?? 30,
        frequency: dto.frequency ?? 'DAILY',
      },
    });
  }

  async updateGoal(userId: string, goalId: string, dto: UpdateLearningGoalDto) {
    const existing = await this.prisma.learningGoal.findFirst({
      where: { id: goalId, userId },
    });
    if (!existing) throw new NotFoundException('Learning goal not found.');

    return this.prisma.learningGoal.update({
      where: { id: goalId },
      data: dto,
    });
  }

  async deleteGoal(userId: string, goalId: string) {
    const existing = await this.prisma.learningGoal.findFirst({
      where: { id: goalId, userId },
    });
    if (!existing) throw new NotFoundException('Learning goal not found.');

    await this.prisma.learningGoal.delete({ where: { id: goalId } });
    return { deleted: true, id: goalId };
  }
}