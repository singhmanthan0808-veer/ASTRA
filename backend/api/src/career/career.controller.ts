import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CareerService } from './career.service.js';
import {
  CreateResumeDto,
  UpdateResumeDto,
  UpsertProfessionalProfileDto,
} from './dto/career.dto.js';

interface AuthenticatedRequest {
  user: { id: string };
}

@ApiTags('Professional Profile & Resumes (M10)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'career', version: '1' })
export class CareerController {
  constructor(private readonly careerService: CareerService) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get professional profile and latest profile analyses' })
  getProfile(@Req() req: AuthenticatedRequest) {
    return this.careerService.getProfessionalProfile(req.user.id);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Create or update the authenticated professional profile' })
  upsertProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpsertProfessionalProfileDto,
  ) {
    return this.careerService.upsertProfessionalProfile(req.user.id, dto);
  }

  @Get('resumes')
  @ApiOperation({ summary: 'List the authenticated user resumes and latest ATS feedback' })
  listResumes(@Req() req: AuthenticatedRequest) {
    return this.careerService.listResumes(req.user.id);
  }

  @Post('resumes')
  @ApiOperation({ summary: 'Create a structured resume' })
  createResume(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateResumeDto,
  ) {
    return this.careerService.createResume(req.user.id, dto);
  }

  @Patch('resumes/:resumeId')
  @ApiOperation({ summary: 'Update an owned structured resume' })
  updateResume(
    @Req() req: AuthenticatedRequest,
    @Param('resumeId', ParseUUIDPipe) resumeId: string,
    @Body() dto: UpdateResumeDto,
  ) {
    return this.careerService.updateResume(req.user.id, resumeId, dto);
  }

  @Delete('resumes/:resumeId')
  @ApiOperation({ summary: 'Delete an owned resume' })
  deleteResume(
    @Req() req: AuthenticatedRequest,
    @Param('resumeId', ParseUUIDPipe) resumeId: string,
  ) {
    return this.careerService.deleteResume(req.user.id, resumeId);
  }
}