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
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CoursesService } from './courses.service.js';
import {
  CourseFilterDto,
  CreateCategoryDto,
  CreateCourseDto,
  CreateCourseModuleDto,
  CreateLearningResourceDto,
  CreateLessonDto,
  UpdateCourseDto,
  UpdateLessonProgressDto,
} from './dto/courses.dto.js';

interface AuthenticatedRequest {
  user: { id: string };
}

@ApiTags('Categories, Courses & Learning (M04)')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: '', version: '1' })
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get('categories')
  @ApiOperation({ summary: 'List course categories and published course counts' })
  listCategories() {
    return this.coursesService.listCategories();
  }

  @Post('categories')
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a course category (Super Admin)' })
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.coursesService.createCategory(dto);
  }

  @Get('courses')
  @ApiOperation({ summary: 'Search, filter, and paginate published courses' })
  listCourses(@Query() query: CourseFilterDto) {
    return this.coursesService.listPublishedCourses(query);
  }

  @Get('courses/me/enrollments')
  @ApiOperation({ summary: 'List the authenticated student course enrollments' })
  listMyEnrollments(@Req() req: AuthenticatedRequest) {
    return this.coursesService.listMyEnrollments(req.user.id);
  }

  @Get('courses/:slug')
  @ApiOperation({ summary: 'Get a published course syllabus and accessible lesson content' })
  getCourseBySlug(
    @Req() req: AuthenticatedRequest,
    @Param('slug') slug: string,
  ) {
    return this.coursesService.getCourseBySlug(slug, req.user.id);
  }

  @Post('courses')
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a course (Super Admin)' })
  createCourse(@Body() dto: CreateCourseDto) {
    return this.coursesService.createCourse(dto);
  }

  @Patch('courses/:courseId')
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update or publish a course (Super Admin)' })
  updateCourse(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: UpdateCourseDto,
  ) {
    return this.coursesService.updateCourse(courseId, dto);
  }

  @Post('courses/:courseId/modules')
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Add a module to a course (Super Admin)' })
  addModule(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: CreateCourseModuleDto,
  ) {
    return this.coursesService.addModule(courseId, dto);
  }

  @Post('courses/modules/:moduleId/lessons')
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Add a lesson to a course module (Super Admin)' })
  addLesson(
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Body() dto: CreateLessonDto,
  ) {
    return this.coursesService.addLesson(moduleId, dto);
  }

  @Post('courses/lessons/:lessonId/resources')
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Attach a learning resource to a lesson (Super Admin)' })
  addResource(
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() dto: CreateLearningResourceDto,
  ) {
    return this.coursesService.addResource(lessonId, dto);
  }

  @Post('courses/:courseId/enroll')
  @ApiOperation({ summary: 'Enroll the authenticated student in a published course' })
  enrollStudent(
    @Req() req: AuthenticatedRequest,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.coursesService.enrollStudent(req.user.id, courseId);
  }

  @Patch('courses/lessons/:lessonId/progress')
  @ApiOperation({ summary: 'Update lesson completion, bookmark, notes, and study time' })
  updateLessonProgress(
    @Req() req: AuthenticatedRequest,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() dto: UpdateLessonProgressDto,
  ) {
    return this.coursesService.updateLessonProgress(req.user.id, lessonId, dto);
  }
}