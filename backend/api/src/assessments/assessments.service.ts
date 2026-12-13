import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AttemptStatus,
  EnrollmentStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CreateAssessmentDto,
  CreateAssessmentQuestionDto,
  ListAssessmentsQueryDto,
  SaveAssessmentAnswerDto,
  UpdateAssessmentDto,
} from './dto/assessments.dto.js';

// The current schema has no per-assessment pass threshold. Keep this MVP rule explicit.
const PASS_THRESHOLD_PERCENT = 60;
const POINTS_PER_OBJECTIVE_QUESTION = 1;

@Injectable()
export class AssessmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublished(query: ListAssessmentsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const where: Prisma.AssessmentWhereInput = {
      isPublished: true,
      ...(query.type ? { type: query.type } : {}),
      ...(query.difficulty ? { difficulty: query.difficulty } : {}),
      ...(query.courseId ? { courseId: query.courseId } : {}),
      ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.assessment.findMany({
        where,
        orderBy: { title: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          courseId: true,
          title: true,
          type: true,
          difficulty: true,
          timeLimitMinutes: true,
          showSolutionsAfterSubmit: true,
          _count: { select: { questions: true, attempts: true } },
          course: { select: { id: true, title: true, slug: true } },
        },
      }),
      this.prisma.assessment.count({ where }),
    ]);

    return {
      items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getPublished(assessmentId: string) {
    const assessment = await this.prisma.assessment.findFirst({
      where: { id: assessmentId, isPublished: true },
      select: {
        id: true,
        courseId: true,
        title: true,
        type: true,
        difficulty: true,
        timeLimitMinutes: true,
        showSolutionsAfterSubmit: true,
        course: { select: { id: true, title: true, slug: true } },
        questions: {
          orderBy: { position: 'asc' },
          select: {
            id: true,
            topicTag: true,
            difficulty: true,
            prompt: true,
            position: true,
            options: {
              orderBy: { position: 'asc' },
              select: { id: true, value: true, label: true, position: true },
            },
          },
        },
      },
    });

    if (!assessment) throw new NotFoundException('Published assessment not found.');
    return assessment;
  }

  async create(dto: CreateAssessmentDto) {
    if (dto.courseId) {
      const course = await this.prisma.course.findUnique({
        where: { id: dto.courseId },
        select: { id: true },
      });
      if (!course) throw new NotFoundException('Course not found.');
    }

    return this.prisma.assessment.create({
      data: {
        courseId: dto.courseId,
        title: dto.title.trim(),
        type: dto.type,
        difficulty: dto.difficulty,
        timeLimitMinutes: dto.timeLimitMinutes,
        showSolutionsAfterSubmit: dto.showSolutionsAfterSubmit ?? false,
        isPublished: dto.isPublished ?? false,
      },
      select: {
        id: true,
        courseId: true,
        title: true,
        type: true,
        difficulty: true,
        timeLimitMinutes: true,
        showSolutionsAfterSubmit: true,
        isPublished: true,
      },
    });
  }

  async update(assessmentId: string, dto: UpdateAssessmentDto) {
    const existing = await this.prisma.assessment.findUnique({
      where: { id: assessmentId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Assessment not found.');

    return this.prisma.assessment.update({
      where: { id: assessmentId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.difficulty !== undefined ? { difficulty: dto.difficulty } : {}),
        ...(dto.timeLimitMinutes !== undefined ? { timeLimitMinutes: dto.timeLimitMinutes } : {}),
        ...(dto.showSolutionsAfterSubmit !== undefined ? { showSolutionsAfterSubmit: dto.showSolutionsAfterSubmit } : {}),
        ...(dto.isPublished !== undefined ? { isPublished: dto.isPublished } : {}),
      },
    });
  }

  async addQuestion(assessmentId: string, dto: CreateAssessmentQuestionDto) {
    const assessment = await this.prisma.assessment.findUnique({
      where: { id: assessmentId },
      select: { id: true },
    });
    if (!assessment) throw new NotFoundException('Assessment not found.');

    if (dto.options?.length) {
      const correctCount = dto.options.filter((option) => option.isCorrect).length;
      if (correctCount !== 1) {
        throw new BadRequestException('A single-choice question must have exactly one correct option.');
      }
      const values = dto.options.map((option) => option.value.trim().toLowerCase());
      const positions = dto.options.map((option) => option.position);
      if (new Set(values).size !== values.length || new Set(positions).size !== positions.length) {
        throw new BadRequestException('Question option values and positions must be unique.');
      }
    }

    try {
      return await this.prisma.question.create({
        data: {
          assessmentId,
          topicTag: dto.topicTag.trim(),
          difficulty: dto.difficulty,
          prompt: dto.prompt.trim(),
          expectedAnswer: dto.expectedAnswer,
          rubric: dto.rubric === undefined ? Prisma.DbNull : dto.rubric as Prisma.InputJsonValue,
          explanation: dto.explanation,
          position: dto.position,
          ...(dto.options?.length
            ? { options: { create: dto.options.map((option) => ({
                value: option.value.trim(),
                label: option.label.trim(),
                isCorrect: option.isCorrect,
                position: option.position,
              })) } }
            : {}),
        },
        select: {
          id: true,
          assessmentId: true,
          topicTag: true,
          difficulty: true,
          prompt: true,
          position: true,
          options: {
            orderBy: { position: 'asc' },
            select: { id: true, value: true, label: true, position: true },
          },
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A question already uses this position in the assessment.');
      }
      throw error;
    }
  }

  async startAttempt(userId: string, assessmentId: string) {
    const assessment = await this.prisma.assessment.findFirst({
      where: { id: assessmentId, isPublished: true },
      select: { id: true, courseId: true, _count: { select: { questions: true } } },
    });
    if (!assessment) throw new NotFoundException('Published assessment not found.');
    if (assessment._count.questions === 0) {
      throw new ConflictException('This assessment does not contain any questions yet.');
    }

    if (assessment.courseId) {
      const enrollment = await this.prisma.enrollment.findFirst({
        where: {
          userId,
          courseId: assessment.courseId,
          status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
        },
        select: { id: true },
      });
      if (!enrollment) throw new ForbiddenException('Enroll in the associated course before starting this assessment.');
    }

    return this.prisma.assessmentAttempt.create({
      data: { userId, assessmentId },
      select: {
        id: true,
        userId: true,
        assessmentId: true,
        status: true,
        startedAt: true,
        assessment: { select: { title: true, timeLimitMinutes: true } },
      },
    });
  }

  async listMyAttempts(userId: string) {
    return this.prisma.assessmentAttempt.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      take: 50,
      select: {
        id: true,
        assessmentId: true,
        status: true,
        startedAt: true,
        submittedAt: true,
        gradedAt: true,
        assessment: { select: { title: true, type: true, difficulty: true } },
        result: { select: { percentage: true, passed: true } },
      },
    });
  }

  async getMyAttempt(userId: string, attemptId: string) {
    const attempt = await this.prisma.assessmentAttempt.findFirst({
      where: { id: attemptId, userId },
      include: {
        assessment: {
          select: {
            id: true,
            title: true,
            type: true,
            difficulty: true,
            timeLimitMinutes: true,
            showSolutionsAfterSubmit: true,
            questions: {
              orderBy: { position: 'asc' },
              select: {
                id: true,
                topicTag: true,
                prompt: true,
                position: true,
                options: { orderBy: { position: 'asc' }, select: { id: true, value: true, label: true, position: true } },
              },
            },
          },
        },
        answers: {
          select: {
            id: true,
            questionId: true,
            selectedOptionId: true,
            answerText: true,
            answerJson: true,
            isCorrect: true,
            awardedPoints: true,
          },
        },
        result: true,
      },
    });
    if (!attempt) throw new NotFoundException('Assessment attempt not found.');

    const isGraded = attempt.status === AttemptStatus.GRADED;
    const revealSolutions = isGraded && attempt.assessment.showSolutionsAfterSubmit;
    return {
      ...attempt,
      answers: attempt.answers.map((answer) => ({
        ...answer,
        isCorrect: revealSolutions ? answer.isCorrect : null,
        awardedPoints: revealSolutions ? answer.awardedPoints : null,
      })),
      result: isGraded ? attempt.result : null,
    };
  }

  async saveAnswer(userId: string, attemptId: string, dto: SaveAssessmentAnswerDto) {
    const hasOption = dto.selectedOptionId !== undefined;
    const hasText = dto.answerText !== undefined;
    const hasJson = dto.answerJson !== undefined;
    if ([hasOption, hasText, hasJson].filter(Boolean).length !== 1) {
      throw new BadRequestException('Provide exactly one of selectedOptionId, answerText, or answerJson.');
    }
    if (hasText && dto.answerText!.trim().length === 0) {
      throw new BadRequestException('answerText cannot be empty.');
    }

    return this.prisma.$transaction(async (tx) => {
      const attempt = await tx.assessmentAttempt.findFirst({
        where: { id: attemptId, userId },
        select: { id: true, assessmentId: true, status: true },
      });
      if (!attempt) throw new NotFoundException('Assessment attempt not found.');
      if (attempt.status !== AttemptStatus.IN_PROGRESS) {
        throw new ConflictException('Answers cannot be changed after the attempt is submitted.');
      }

      const question = await tx.question.findFirst({
        where: { id: dto.questionId, assessmentId: attempt.assessmentId },
        select: { id: true, options: { select: { id: true } } },
      });
      if (!question) throw new BadRequestException('Question does not belong to this assessment.');

      if (hasOption) {
        const option = question.options.find((item) => item.id === dto.selectedOptionId);
        if (!option) throw new BadRequestException('Selected option does not belong to this question.');
      } else if (question.options.length > 0) {
        throw new BadRequestException('Select one of the available options for this question.');
      }

      const answerJson = hasJson ? dto.answerJson as Prisma.InputJsonValue : Prisma.DbNull;
      return tx.studentAnswer.upsert({
        where: { attemptId_questionId: { attemptId, questionId: question.id } },
        create: {
          attemptId,
          questionId: question.id,
          selectedOptionId: dto.selectedOptionId ?? null,
          answerText: dto.answerText?.trim() ?? null,
          answerJson,
        },
        update: {
          selectedOptionId: dto.selectedOptionId ?? null,
          answerText: dto.answerText?.trim() ?? null,
          answerJson,
          isCorrect: null,
          awardedPoints: null,
        },
        select: { id: true, attemptId: true, questionId: true, selectedOptionId: true },
      });
    });
  }

  async submitAttempt(userId: string, attemptId: string) {
    return this.prisma.$transaction(async (tx) => {
      const attempt = await tx.assessmentAttempt.findFirst({
        where: { id: attemptId, userId },
        include: {
          assessment: {
            include: {
              questions: {
                orderBy: { position: 'asc' },
                include: { options: { orderBy: { position: 'asc' } } },
              },
            },
          },
          answers: true,
        },
      });
      if (!attempt) throw new NotFoundException('Assessment attempt not found.');
      if (attempt.status !== AttemptStatus.IN_PROGRESS) {
        throw new ConflictException('Only an in-progress assessment attempt can be submitted.');
      }

      const questions = attempt.assessment.questions;
      if (questions.length === 0) throw new ConflictException('Assessment has no questions.');

      const subjectiveQuestions = questions.filter((question) => question.options.length === 0);
      const answerByQuestion = new Map(attempt.answers.map((answer) => [answer.questionId, answer]));
      const objectiveQuestions = questions.filter((question) => question.options.length > 0);
      let rawScore = 0;
      const topicStats = new Map<string, { total: number; correct: number }>();
      const weakTopics: Array<{ topicTag: string; totalQuestions: number; correctAnswers: number; accuracyPercent: number }> = [];

      for (const question of objectiveQuestions) {
        const stats = topicStats.get(question.topicTag) ?? { total: 0, correct: 0 };
        stats.total += 1;
        const answer = answerByQuestion.get(question.id);
        const correctOption = question.options.find((option) => option.isCorrect);
        if (!correctOption) throw new ConflictException(`Question ${question.id} has no correct option configured.`);

        const isCorrect = Boolean(answer && answer.selectedOptionId === correctOption.id);
        if (isCorrect) {
          rawScore += POINTS_PER_OBJECTIVE_QUESTION;
          stats.correct += 1;
        }
        if (answer) {
          await tx.studentAnswer.update({
            where: { attemptId_questionId: { attemptId, questionId: question.id } },
            data: {
              isCorrect,
              awardedPoints: isCorrect ? POINTS_PER_OBJECTIVE_QUESTION : 0,
            },
          });
        }
        topicStats.set(question.topicTag, stats);
      }

      for (const [topicTag, stats] of topicStats.entries()) {
        const accuracyPercent = Number(((stats.correct / stats.total) * 100).toFixed(2));
        if (accuracyPercent < PASS_THRESHOLD_PERCENT) {
          weakTopics.push({
            topicTag,
            totalQuestions: stats.total,
            correctAnswers: stats.correct,
            accuracyPercent,
          });
        }
      }

      const now = new Date();
      if (subjectiveQuestions.length > 0) {
        await tx.assessmentAttempt.update({
          where: { id: attemptId },
          data: { status: AttemptStatus.SUBMITTED, submittedAt: now },
        });
        return {
          id: attemptId,
          status: AttemptStatus.SUBMITTED,
          gradingStatus: 'PENDING_REVIEW',
          objectiveProvisionalScore: {
            rawScore,
            maxScore: objectiveQuestions.length * POINTS_PER_OBJECTIVE_QUESTION,
          },
          pendingReviewQuestionIds: subjectiveQuestions.map((question) => question.id),
          message: 'Objective questions were scored. Free-response questions require manual or AI review before a final result is issued.',
        };
      }

      const maxScore = objectiveQuestions.length * POINTS_PER_OBJECTIVE_QUESTION;
      const percentage = maxScore > 0 ? Number(((rawScore / maxScore) * 100).toFixed(2)) : 0;
      const passed = percentage >= PASS_THRESHOLD_PERCENT;

      const result = await tx.assessmentResult.create({
        data: {
          attemptId,
          rawScore,
          maxScore,
          percentage,
          passed,
          weakTopics: weakTopics as Prisma.InputJsonValue,
          feedback: {
            gradingMode: 'DETERMINISTIC_SINGLE_CHOICE',
            passThresholdPercent: PASS_THRESHOLD_PERCENT,
          } as Prisma.InputJsonValue,
          gradedAt: now,
        },
      });

      await tx.assessmentAttempt.update({
        where: { id: attemptId },
        data: { status: AttemptStatus.GRADED, submittedAt: now, gradedAt: now },
      });

      for (const [skillCode, stats] of topicStats.entries()) {
        const masteryScore = Number(((stats.correct / stats.total) * 100).toFixed(2));
        const mastery = await tx.skillMastery.upsert({
          where: { userId_skillCode: { userId, skillCode } },
          create: { userId, skillCode, masteryScore, lastPracticed: now },
          update: { masteryScore, lastPracticed: now },
          select: { id: true },
        });
        await tx.skillMasteryHistory.create({
          data: {
            userId,
            skillCode,
            skillMasteryId: mastery.id,
            masteryScore,
            source: `ASSESSMENT:${attempt.assessmentId}`,
            recordedAt: now,
          },
        });
      }

      return {
        id: attemptId,
        status: AttemptStatus.GRADED,
        gradingStatus: 'GRADED',
        result: {
          id: result.id,
          rawScore: result.rawScore,
          maxScore: result.maxScore,
          percentage: result.percentage,
          passed: result.passed,
          weakTopics: result.weakTopics,
        },
      };
    });
  }

  async getMyResult(userId: string, attemptId: string) {
    const attempt = await this.prisma.assessmentAttempt.findFirst({
      where: { id: attemptId, userId },
      select: {
        id: true,
        status: true,
        assessment: { select: { showSolutionsAfterSubmit: true } },
        result: true,
        answers: {
          select: {
            questionId: true,
            selectedOptionId: true,
            answerText: true,
            isCorrect: true,
            awardedPoints: true,
            question: {
              select: {
                prompt: true,
                explanation: true,
                expectedAnswer: true,
                options: { select: { id: true, value: true, label: true, isCorrect: true } },
              },
            },
          },
        },
      },
    });
    if (!attempt) throw new NotFoundException('Assessment attempt not found.');
    if (!attempt.result) {
      return {
        available: false,
        attemptId,
        status: attempt.status,
        message: attempt.status === AttemptStatus.SUBMITTED
          ? 'Your free-response answers are awaiting review.'
          : 'The assessment has not been graded yet.',
      };
    }

    const response: Record<string, unknown> = {
      available: true,
      attemptId,
      status: attempt.status,
      result: attempt.result,
    };

    if (attempt.assessment.showSolutionsAfterSubmit) {
      response.answerReview = attempt.answers.map((answer) => ({
        questionId: answer.questionId,
        prompt: answer.question.prompt,
        selectedOptionId: answer.selectedOptionId,
        answerText: answer.answerText,
        isCorrect: answer.isCorrect,
        awardedPoints: answer.awardedPoints,
        explanation: answer.question.explanation,
        expectedAnswer: answer.question.expectedAnswer,
        options: answer.question.options,
      }));
    }

    return response;
  }
}