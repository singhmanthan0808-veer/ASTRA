import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { DiagnosticSurveysService } from './diagnostic-surveys.service.js';
import { SaveDiagnosticAnswerDto } from './dto/save-diagnostic-answer.dto.js';
import { ListDiagnosticAttemptsQueryDto } from './dto/list-diagnostic-attempts-query.dto.js';

interface AuthenticatedRequest {
  user: {
    id: string;
  };
}

@ApiTags('Diagnostic Survey Attempts')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller({
  path: 'diagnostic-survey-attempts',
  version: '1',
})
export class DiagnosticSurveyAttemptsController {
  constructor(
    private readonly diagnosticSurveysService: DiagnosticSurveysService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List the authenticated student diagnostic attempts' })
  listMyAttempts(
    @Req() req: AuthenticatedRequest,
    @Query() query: ListDiagnosticAttemptsQueryDto,
  ) {
    return this.diagnosticSurveysService.listMyAttempts(
      req.user.id,
      query,
    );
  }

  @Get(':attemptId')
  @ApiOperation({ summary: 'Get one of the authenticated student attempts' })
  getMyAttempt(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId', new ParseUUIDPipe()) attemptId: string,
  ) {
    return this.diagnosticSurveysService.getMyAttempt(
      req.user.id,
      attemptId,
    );
  }

  @Post(':attemptId/answers')
  @ApiOperation({ summary: 'Save or replace one answer in an in-progress attempt' })
  saveAnswer(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId', new ParseUUIDPipe()) attemptId: string,
    @Body() dto: SaveDiagnosticAnswerDto,
  ) {
    return this.diagnosticSurveysService.saveAnswer(
      req.user.id,
      attemptId,
      dto,
    );
  }

  @Post(':attemptId/submit')
  @ApiOperation({ summary: 'Submit an in-progress diagnostic attempt' })
  submitAttempt(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId', new ParseUUIDPipe()) attemptId: string,
  ) {
    return this.diagnosticSurveysService.submitAttempt(
      req.user.id,
      attemptId,
    );
  }

  @Get(':attemptId/report')
  @ApiOperation({ summary: 'Get the diagnostic report for an attempt' })
  getMyReport(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId', new ParseUUIDPipe()) attemptId: string,
  ) {
    return this.diagnosticSurveysService.getMyReport(
      req.user.id,
      attemptId,
    );
  }
}
