import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { GlobalRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import {
  CreateAssessmentDto,
  CreateAssessmentQuestionDto,
  ListAssessmentsQueryDto,
  UpdateAssessmentDto,
} from './dto/assessments.dto.js';
import { AssessmentsService } from './assessments.service.js';

interface AuthenticatedRequest {
  user: { id: string };
}

@ApiTags('Assessments')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'assessments', version: '1' })
export class AssessmentsController {
  constructor(private readonly assessments: AssessmentsService) {}

  @Get()
  @ApiOperation({ summary: 'List published assessments with filters and pagination.' })
  listPublished(@Query() query: ListAssessmentsQueryDto) {
    return this.assessments.listPublished(query);
  }

  @Get(':assessmentId')
  @ApiOperation({ summary: 'Get a published assessment and its student-safe question content.' })
  getPublished(@Param('assessmentId', new ParseUUIDPipe()) assessmentId: string) {
    return this.assessments.getPublished(assessmentId);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create an assessment (Super Admin).' })
  create(@Body() dto: CreateAssessmentDto) {
    return this.assessments.create(dto);
  }

  @Patch(':assessmentId')
  @UseGuards(RolesGuard)
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update assessment metadata or publication state (Super Admin).' })
  update(
    @Param('assessmentId', new ParseUUIDPipe()) assessmentId: string,
    @Body() dto: UpdateAssessmentDto,
  ) {
    return this.assessments.update(assessmentId, dto);
  }

  @Post(':assessmentId/questions')
  @UseGuards(RolesGuard)
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Add an objective or free-response question (Super Admin).' })
  addQuestion(
    @Param('assessmentId', new ParseUUIDPipe()) assessmentId: string,
    @Body() dto: CreateAssessmentQuestionDto,
  ) {
    return this.assessments.addQuestion(assessmentId, dto);
  }

  @Post(':assessmentId/attempts')
  @ApiOperation({ summary: 'Start an assessment attempt for the authenticated student.' })
  startAttempt(
    @Req() req: AuthenticatedRequest,
    @Param('assessmentId', new ParseUUIDPipe()) assessmentId: string,
  ) {
    return this.assessments.startAttempt(req.user.id, assessmentId);
  }
}

@ApiTags('Assessment Attempts')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'assessment-attempts', version: '1' })
export class AssessmentAttemptsController {
  constructor(private readonly assessments: AssessmentsService) {}

  @Get('me')
  @ApiOperation({ summary: 'List the authenticated student assessment attempts.' })
  listMine(@Req() req: AuthenticatedRequest) {
    return this.assessments.listMyAttempts(req.user.id);
  }

  @Get(':attemptId')
  @ApiOperation({ summary: 'Get an owned assessment attempt.' })
  getMine(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId', new ParseUUIDPipe()) attemptId: string,
  ) {
    return this.assessments.getMyAttempt(req.user.id, attemptId);
  }

  @Post(':attemptId/answers')
  @ApiOperation({ summary: 'Save or replace one answer in an in-progress attempt.' })
  saveAnswer(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId', new ParseUUIDPipe()) attemptId: string,
    @Body() dto: import('./dto/assessments.dto.js').SaveAssessmentAnswerDto,
  ) {
    return this.assessments.saveAnswer(req.user.id, attemptId, dto);
  }

  @Post(':attemptId/submit')
  @ApiOperation({ summary: 'Submit and automatically grade single-choice questions.' })
  submit(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId', new ParseUUIDPipe()) attemptId: string,
  ) {
    return this.assessments.submitAttempt(req.user.id, attemptId);
  }

  @Get(':attemptId/result')
  @ApiOperation({ summary: 'Get the result when grading is complete.' })
  result(
    @Req() req: AuthenticatedRequest,
    @Param('attemptId', new ParseUUIDPipe()) attemptId: string,
  ) {
    return this.assessments.getMyResult(req.user.id, attemptId);
  }
}