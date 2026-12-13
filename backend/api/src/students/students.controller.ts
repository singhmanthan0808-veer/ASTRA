import {
  Body,
  Controller,
  Get,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { UpdateStudentProfileDto } from './dto/update-student-profile.dto.js';
import { StudentsService } from './students.service.js';
import { StudentIntelligenceService } from './student-intelligence.service.js';

interface AuthenticatedRequest {
  user: {
    id: string;
  };
}

@ApiTags('Student Profile')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'students/me', version: '1' })
export class StudentProfileController {
  constructor(
    private readonly studentsService: StudentsService,
  ) {}

  @Get('profile')
  @ApiOperation({
    summary: 'Get the authenticated student profile',
  })
  getMyProfile(@Req() req: AuthenticatedRequest) {
    return this.studentsService.getMyProfile(req.user.id);
  }

  @Patch('profile')
  @ApiOperation({
    summary: 'Create or update the authenticated student profile',
  })
  updateMyProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateStudentProfileDto,
  ) {
    return this.studentsService.updateMyProfile(
      req.user.id,
      dto,
    );
  }
}

@ApiTags('Student Intelligence')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller({
  path: 'students/me/intelligence',
  version: '1',
})
export class StudentIntelligenceController {
  constructor(
    private readonly intelligenceService: StudentIntelligenceService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Get the authenticated student intelligence analysis',
  })
  getMyIntelligence(@Req() req: AuthenticatedRequest) {
    return this.intelligenceService.getMyIntelligence(req.user.id);
  }
}