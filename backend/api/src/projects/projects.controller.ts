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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GlobalRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import {
  CreateProjectDto,
  ProjectFilterDto,
  SubmitProjectDto,
  UpsertPortfolioDto,
} from './dto/projects.dto.js';
import { ProjectsService } from './projects.service.js';

@ApiTags('Projects (M09)')
@Controller({ path: 'projects', version: '1' })
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  @ApiOperation({ summary: 'List published projects with filters and pagination' })
  listProjects(@Query() query: ProjectFilterDto) {
    return this.projectsService.listProjects(query);
  }

  @Get('me/submissions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('bearer')
  @ApiOperation({ summary: 'List the authenticated student project submissions' })
  listMySubmissions(@Req() req: any) {
    return this.projectsService.listMySubmissions(req.user.id);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get a published project and its roadmap by slug' })
  getProjectBySlug(@Param('slug') slug: string) {
    return this.projectsService.getProjectBySlug(slug);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiBearerAuth('bearer')
  @ApiOperation({ summary: 'Create a project (Super Admin)' })
  createProject(@Body() dto: CreateProjectDto) {
    return this.projectsService.createProject(dto);
  }

  @Post(':projectId/submissions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('bearer')
  @ApiOperation({ summary: 'Submit a project repository and optional live demo' })
  submitProject(
    @Req() req: any,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: SubmitProjectDto,
  ) {
    return this.projectsService.submitProject(req.user.id, projectId, dto);
  }
}

@ApiTags('Portfolio (M09)')
@Controller({ path: 'portfolio', version: '1' })
export class PortfolioController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('bearer')
  @ApiOperation({ summary: 'Get the authenticated student portfolio' })
  getMyPortfolio(@Req() req: any) {
    return this.projectsService.getMyPortfolio(req.user.id);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('bearer')
  @ApiOperation({ summary: 'Create or update the authenticated student portfolio' })
  upsertMyPortfolio(@Req() req: any, @Body() dto: UpsertPortfolioDto) {
    return this.projectsService.upsertMyPortfolio(req.user.id, dto);
  }

  @Get('public/:slug')
  @ApiOperation({ summary: 'View a public student portfolio' })
  getPublicPortfolio(@Param('slug') slug: string) {
    return this.projectsService.getPublicPortfolio(slug);
  }
}