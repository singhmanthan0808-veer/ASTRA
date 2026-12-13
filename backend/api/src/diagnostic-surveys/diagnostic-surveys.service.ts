import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DiagnosticAttemptStatus, Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';
import { SaveDiagnosticAnswerDto } from './dto/save-diagnostic-answer.dto.js';
import { ListDiagnosticAttemptsQueryDto } from './dto/list-diagnostic-attempts-query.dto.js';
import {
  scoreCoreResponses,
  scoreFollowUpResponses,
  type DiagnosticScoringAnswer,
} from './diagnostic-scoring.js';

@Injectable()
export class DiagnosticSurveysService {
  constructor(private readonly prisma: PrismaService) {}

  // Students receive only the universal CORE questions from survey endpoints.
  private readonly coreSurveyQuestions = {
    where: { stage: 'CORE' as const },
    orderBy: { position: 'asc' as const },
    select: {
      id: true,
      code: true,
      prompt: true,
      questionType: true,
      position: true,
      isRequired: true,
      isScored: true,
      options: {
        orderBy: { position: 'asc' as const },
        select: {
          id: true,
          value: true,
          label: true,
          position: true,
        },
      },
    },
  };

  async listActiveSurveys() {
    return this.prisma.diagnosticSurvey.findMany({
      where: { isActive: true },
      orderBy: [{ code: 'asc' }, { version: 'desc' }],
      select: {
        id: true,
        code: true,
        version: true,
        title: true,
        description: true,
        createdAt: true,
        questions: this.coreSurveyQuestions,
      },
    });
  }

  async getActiveSurvey(surveyId: string) {
    const survey = await this.prisma.diagnosticSurvey.findFirst({
      where: { id: surveyId, isActive: true },
      select: {
        id: true,
        code: true,
        version: true,
        title: true,
        description: true,
        createdAt: true,
        questions: this.coreSurveyQuestions,
      },
    });

    if (!survey) {
      throw new NotFoundException('Active diagnostic survey not found.');
    }

    return survey;
  }

  async startAttempt(userId: string, surveyId: string) {
    const survey = await this.prisma.diagnosticSurvey.findFirst({
      where: { id: surveyId, isActive: true },
      select: { id: true },
    });

    if (!survey) {
      throw new NotFoundException('Active diagnostic survey not found.');
    }

    return this.prisma.diagnosticSurveyAttempt.create({
      data: { userId, surveyId },
      select: {
        id: true,
        userId: true,
        surveyId: true,
        status: true,
        startedAt: true,
        submittedAt: true,
        analyzedAt: true,
        coreSubmittedAt: true,
        selectedFollowUpCode: true,
        followUpSetVersion: true,
      },
    });
  }

  async listMyAttempts(
    userId: string,
    query: ListDiagnosticAttemptsQueryDto,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.diagnosticSurveyAttempt.findMany({
        where: { userId },
        orderBy: { startedAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          surveyId: true,
          status: true,
          startedAt: true,
          submittedAt: true,
          analyzedAt: true,
          coreSubmittedAt: true,
          selectedFollowUpCode: true,
          followUpSetVersion: true,
          survey: {
            select: { code: true, version: true, title: true },
          },
          _count: { select: { answers: true } },
        },
      }),
      this.prisma.diagnosticSurveyAttempt.count({ where: { userId } }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getMyAttempt(userId: string, attemptId: string) {
    const attempt = await this.prisma.diagnosticSurveyAttempt.findFirst({
      where: { id: attemptId, userId },
      select: {
        id: true,
        userId: true,
        surveyId: true,
        status: true,
        startedAt: true,
        submittedAt: true,
        analyzedAt: true,
        coreSubmittedAt: true,
        selectedFollowUpCode: true,
        followUpSetVersion: true,
        followUpSelectedAt: true,
        survey: {
          select: {
            id: true,
            code: true,
            version: true,
            title: true,
            description: true,
            questions: this.coreSurveyQuestions,
          },
        },
        answers: {
          where: { question: { is: { stage: 'CORE' } } },
          select: {
            id: true,
            questionId: true,
            optionId: true,
            answerText: true,
            answerJson: true,
            question: {
              select: { id: true, code: true, prompt: true },
            },
            option: {
              select: { id: true, value: true, label: true },
            },
          },
        },
      },
    });

    if (!attempt) {
      throw new NotFoundException('Diagnostic attempt not found.');
    }

    // Internal score snapshots and routing evidence are deliberately not
    // returned by this student-facing endpoint.
    return attempt;
  }

  async saveAnswer(
    userId: string,
    attemptId: string,
    dto: SaveDiagnosticAnswerDto,
  ) {
    const hasOption = dto.optionId !== undefined;
    const hasText = dto.answerText !== undefined;
    const hasJson = dto.answerJson !== undefined;
    const suppliedValues = [hasOption, hasText, hasJson].filter(Boolean).length;

    if (suppliedValues !== 1) {
      throw new BadRequestException(
        'Provide exactly one of optionId, answerText, or answerJson.',
      );
    }
    if (hasText && dto.answerText!.trim().length === 0) {
      throw new BadRequestException('answerText cannot be empty.');
    }
    if (hasJson && dto.answerJson === null) {
      throw new BadRequestException('answerJson cannot be null.');
    }

    return this.prisma.$transaction(async (tx) => {
      const attempt = await tx.diagnosticSurveyAttempt.findFirst({
        where: { id: attemptId, userId },
        select: {
          id: true,
          surveyId: true,
          status: true,
          selectedFollowUpCode: true,
        },
      });

      if (!attempt) {
        throw new NotFoundException('Diagnostic attempt not found.');
      }

      const question = await tx.diagnosticQuestion.findFirst({
        where: { id: dto.questionId, surveyId: attempt.surveyId },
        select: {
          id: true,
          stage: true,
          patternCode: true,
        },
      });

      if (!question) {
        throw new BadRequestException(
          'Question does not belong to this diagnostic survey.',
        );
      }

      if (
        attempt.status === DiagnosticAttemptStatus.IN_PROGRESS &&
        question.stage !== 'CORE'
      ) {
        throw new ConflictException(
          'Only CORE questions can be answered before core submission.',
        );
      }

      if (
        attempt.status === DiagnosticAttemptStatus.FOLLOW_UP_IN_PROGRESS &&
        (question.stage !== 'FOLLOW_UP' ||
          !attempt.selectedFollowUpCode ||
          question.patternCode !== attempt.selectedFollowUpCode)
      ) {
        throw new ConflictException(
          'Only questions from the selected follow-up set can be answered.',
        );
      }

      if (
        attempt.status !== DiagnosticAttemptStatus.IN_PROGRESS &&
        attempt.status !== DiagnosticAttemptStatus.FOLLOW_UP_IN_PROGRESS
      ) {
        throw new ConflictException(
          'Answers cannot be changed after the diagnostic stage is submitted.',
        );
      }

      let selectedOption: {
        id: string;
        scorePoints: number | null;
        signalCode: string | null;
      } | null = null;

      if (dto.optionId) {
        selectedOption = await tx.diagnosticOption.findFirst({
          where: { id: dto.optionId, questionId: question.id },
          select: { id: true, scorePoints: true, signalCode: true },
        });

        if (!selectedOption) {
          throw new BadRequestException(
            'Selected option does not belong to the supplied question.',
          );
        }
      }

      const answerJson = hasJson
        ? (dto.answerJson as Prisma.InputJsonValue)
        : Prisma.DbNull;

      const saved = await tx.diagnosticAnswer.upsert({
        where: {
          attemptId_questionId: {
            attemptId,
            questionId: question.id,
          },
        },
        create: {
          attemptId,
          questionId: question.id,
          optionId: selectedOption?.id ?? null,
          answerText: dto.answerText?.trim() ?? null,
          answerJson,
          scorePoints: selectedOption?.scorePoints ?? null,
          signalCode: selectedOption?.signalCode ?? null,
        },
        update: {
          optionId: selectedOption?.id ?? null,
          answerText: dto.answerText?.trim() ?? null,
          answerJson,
          scorePoints: selectedOption?.scorePoints ?? null,
          signalCode: selectedOption?.signalCode ?? null,
        },
        select: {
          id: true,
          attemptId: true,
          questionId: true,
          optionId: true,
          answerText: true,
          answerJson: true,
        },
      });

      return saved;
    });
  }

  async submitAttempt(userId: string, attemptId: string) {
    return this.prisma.$transaction(async (tx) => {
      const attempt = await tx.diagnosticSurveyAttempt.findFirst({
        where: { id: attemptId, userId },
        select: {
          id: true,
          status: true,
          survey: { select: { version: true } },
          answers: {
            where: { question: { is: { stage: 'CORE' } } },
            select: {
              scorePoints: true,
              signalCode: true,
              question: { select: { code: true } },
            },
          },
        },
      });

      if (!attempt) {
        throw new NotFoundException('Diagnostic attempt not found.');
      }
      if (attempt.status !== DiagnosticAttemptStatus.IN_PROGRESS) {
        throw new ConflictException(
          'Only an in-progress CORE stage can be submitted.',
        );
      }

      const scoringAnswers: DiagnosticScoringAnswer[] = attempt.answers.map(
        (answer) => ({
          questionCode: answer.question.code,
          scorePoints: answer.scorePoints,
          signalCode: answer.signalCode,
        }),
      );
      const scoring = scoreCoreResponses(scoringAnswers);
      const selectedCode = scoring.routing.selectedFollowUpCode;
      const now = new Date();

      const updated = await tx.diagnosticSurveyAttempt.update({
        where: { id: attemptId },
        data: {
          status: selectedCode
            ? DiagnosticAttemptStatus.FOLLOW_UP_IN_PROGRESS
            : DiagnosticAttemptStatus.SUBMITTED,
          coreSubmittedAt: now,
          selectedFollowUpCode: selectedCode,
          followUpSetVersion: selectedCode ? attempt.survey.version : null,
          followUpSelectedAt: selectedCode ? now : null,
          coreScoringResult: scoring as unknown as Prisma.InputJsonValue,
          submittedAt: selectedCode ? null : now,
        },
        select: {
          id: true,
          userId: true,
          surveyId: true,
          status: true,
          startedAt: true,
          coreSubmittedAt: true,
          selectedFollowUpCode: true,
          followUpSetVersion: true,
          followUpSelectedAt: true,
          submittedAt: true,
        },
      });

      return {
        ...updated,
        followUpAvailable: Boolean(selectedCode),
        nextStep: selectedCode ? 'ANSWER_FOLLOW_UP' : 'WAIT_FOR_REPORT',
        routingStatus: scoring.routing.status,
      };
    });
  }

  async getFollowUpQuestions(userId: string, attemptId: string) {
    const attempt = await this.prisma.diagnosticSurveyAttempt.findFirst({
      where: { id: attemptId, userId },
      select: {
        id: true,
        surveyId: true,
        status: true,
        selectedFollowUpCode: true,
        followUpSetVersion: true,
      },
    });

    if (!attempt) {
      throw new NotFoundException('Diagnostic attempt not found.');
    }
    if (
      attempt.status !== DiagnosticAttemptStatus.FOLLOW_UP_IN_PROGRESS ||
      !attempt.selectedFollowUpCode
    ) {
      throw new ConflictException(
        'This attempt does not have an active follow-up stage.',
      );
    }

    const questions = await this.prisma.diagnosticQuestion.findMany({
      where: {
        surveyId: attempt.surveyId,
        stage: 'FOLLOW_UP',
        patternCode: attempt.selectedFollowUpCode,
      },
      orderBy: { position: 'asc' },
      select: {
        id: true,
        code: true,
        prompt: true,
        questionType: true,
        position: true,
        isRequired: true,
        isScored: true,
        options: {
          orderBy: { position: 'asc' },
          select: {
            id: true,
            value: true,
            label: true,
            position: true,
          },
        },
      },
    });

    if (questions.length !== 6) {
      throw new ConflictException(
        'The selected follow-up set is not configured with exactly six questions.',
      );
    }

    const answers = await this.prisma.diagnosticAnswer.findMany({
      where: {
        attemptId,
        question: {
          is: {
            stage: 'FOLLOW_UP',
            patternCode: attempt.selectedFollowUpCode,
          },
        },
      },
      select: {
        questionId: true,
        optionId: true,
        answerText: true,
        answerJson: true,
      },
    });

    return {
      attemptId,
      status: attempt.status,
      selectedFollowUpCode: attempt.selectedFollowUpCode,
      followUpSetVersion: attempt.followUpSetVersion,
      questions,
      answers,
    };
  }

  async submitFollowUp(userId: string, attemptId: string) {
    return this.prisma.$transaction(async (tx) => {
      const attempt = await tx.diagnosticSurveyAttempt.findFirst({
        where: { id: attemptId, userId },
        select: {
          id: true,
          status: true,
          selectedFollowUpCode: true,
          followUpSetVersion: true,
          answers: {
            where: {
              question: {
                is: { stage: 'FOLLOW_UP' },
              },
            },
            select: {
              scorePoints: true,
              signalCode: true,
              question: { select: { code: true, patternCode: true } },
            },
          },
        },
      });

      if (!attempt) {
        throw new NotFoundException('Diagnostic attempt not found.');
      }
      if (
        attempt.status !== DiagnosticAttemptStatus.FOLLOW_UP_IN_PROGRESS ||
        !attempt.selectedFollowUpCode
      ) {
        throw new ConflictException(
          'Only an active follow-up stage can be submitted.',
        );
      }

      const relevantAnswers = attempt.answers.filter(
        (answer) =>
          answer.question.patternCode === attempt.selectedFollowUpCode,
      );
      const scoringAnswers: DiagnosticScoringAnswer[] = relevantAnswers.map(
        (answer) => ({
          questionCode: answer.question.code,
          scorePoints: answer.scorePoints,
          signalCode: answer.signalCode,
        }),
      );
      const scoring = scoreFollowUpResponses(scoringAnswers);
      const contextOnlyAnsweredQuestionCodes = relevantAnswers
        .filter((answer) => answer.scorePoints === null)
        .map((answer) => answer.question.code);

      const followUpScoringResult = {
        ...scoring,
        selectedFollowUpCode: attempt.selectedFollowUpCode,
        followUpSetVersion: attempt.followUpSetVersion,
        contextOnlyAnsweredQuestionCodes,
        // Pattern-specific contradiction rules require a separate review of
        // each follow-up set. Until those rules are implemented, do not claim
        // that core/follow-up consistency has been evaluated.
        consistencyStatus: 'NOT_EVALUATED',
      };

      const now = new Date();
      const updated = await tx.diagnosticSurveyAttempt.update({
        where: { id: attemptId },
        data: {
          status: DiagnosticAttemptStatus.SUBMITTED,
          submittedAt: now,
          followUpScoringResult:
            followUpScoringResult as unknown as Prisma.InputJsonValue,
        },
        select: {
          id: true,
          userId: true,
          surveyId: true,
          status: true,
          coreSubmittedAt: true,
          selectedFollowUpCode: true,
          followUpSetVersion: true,
          submittedAt: true,
        },
      });

      return {
        ...updated,
        followUpComplete: scoring.complete,
        followUpConsistency: 'NOT_EVALUATED',
        nextStep: 'WAIT_FOR_REPORT',
      };
    });
  }

  async getMyReport(userId: string, attemptId: string) {
    const attempt = await this.prisma.diagnosticSurveyAttempt.findFirst({
      where: { id: attemptId, userId },
      select: { id: true, status: true },
    });

    if (!attempt) {
      throw new NotFoundException('Diagnostic attempt not found.');
    }

    if (
      attempt.status === DiagnosticAttemptStatus.IN_PROGRESS ||
      attempt.status === DiagnosticAttemptStatus.FOLLOW_UP_IN_PROGRESS
    ) {
      return {
        available: false,
        attemptId,
        status: attempt.status,
        report: null,
        message: 'Complete the diagnostic questions before requesting a report.',
      };
    }

    const report = await this.prisma.diagnosticReport.findUnique({
      where: { attemptId },
      select: {
        id: true,
        attemptId: true,
        intelligenceId: true,
        summary: true,
        recommendations: true,
        generatedAt: true,
      },
    });

    if (!report) {
      return {
        available: false,
        attemptId,
        status: attempt.status,
        report: null,
        message: 'No diagnostic report has been generated yet.',
      };
    }

    return { available: true, attemptId, status: attempt.status, report };
  }
}
