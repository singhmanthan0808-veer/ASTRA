import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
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

interface AuthenticatedRequest {
  user: {
    id: string;
  };
}

@ApiTags('Diagnostic Surveys')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller({
  path: 'diagnostic-surveys',
  version: '1',
})
export class DiagnosticSurveysController {
  constructor(
    private readonly diagnosticSurveysService: DiagnosticSurveysService,
  ) {}

  @Get('active')
  @ApiOperation({ summary: 'List active diagnostic surveys' })
  listActiveSurveys() {
    return this.diagnosticSurveysService.listActiveSurveys();
  }

  @Get(':surveyId')
  @ApiOperation({ summary: 'Get an active diagnostic survey and its questions' })
  getActiveSurvey(
    @Param('surveyId', new ParseUUIDPipe()) surveyId: string,
  ) {
    return this.diagnosticSurveysService.getActiveSurvey(surveyId);
  }

  @Post(':surveyId/attempts')
  @ApiOperation({ summary: 'Start a new diagnostic survey attempt' })
  startAttempt(
    @Req() req: AuthenticatedRequest,
    @Param('surveyId', new ParseUUIDPipe()) surveyId: string,
  ) {
    return this.diagnosticSurveysService.startAttempt(
      req.user.id,
      surveyId,
    );
  }
}
