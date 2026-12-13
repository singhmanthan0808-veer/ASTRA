import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CourseStatus, EnrollmentStatus, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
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

@Injectable()
export class CoursesService {
  constructor(private readonly prisma: PrismaService) {}

  async listCategories() {
    return this.prisma.category.findMany({
      include: {
        _count: {
          select: {
            courses: { where: { status: CourseStatus.PUBLISHED } },
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async createCategory(dto: CreateCategoryDto) {
    try {
      return await this.prisma.category.create({
        data: {
          name: dto.name.trim(),
          slug: dto.slug.trim().toLowerCase(),
          description: dto.description?.trim(),
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A category with this name or slug already exists.');
      }
      throw error;
    }
  }

  async listPublishedCourses(query: CourseFilterDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const where: Prisma.CourseWhereInput = {
      status: CourseStatus.PUBLISHED,
      ...(query.categorySlug ? { category: { slug: query.categorySlug } } : {}),
      ...(query.level ? { level: query.level } : {}),
      ...(typeof query.isPremium === 'boolean' ? { isPremium: query.isPremium } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';
    const orderBy = { [sortBy]: sortOrder } as Prisma.CourseOrderByWithRelationInput;

    const [items, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          _count: { select: { modules: true, enrollments: true } },
        },
      }),
      this.prisma.course.count({ where }),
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

  async getCourseBySlug(slug: string, userId: string) {
    const course = await this.prisma.course.findFirst({
      where: { slug, status: CourseStatus.PUBLISHED },
      include: {
        category: true,
        modules: {
          orderBy: { position: 'asc' },
          include: {
            lessons: {
              orderBy: { position: 'asc' },
              include: { resources: true },
            },
          },
        },
      },
    });

    if (!course) throw new NotFoundException('Published course not found.');

    const [enrollment, entitlement] = await Promise.all([
      this.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId: course.id } },
        select: { status: true },
      }),
      course.isPremium
        ? this.prisma.entitlement.findFirst({
            where: {
              userId,
              status: 'ACTIVE',
              OR: [
                { scopeType: 'ALL_ACCESS' },
                { scopeType: 'COURSE', resourceId: course.id },
              ],
            },
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);

    const hasAccess =
      !course.isPremium ||
      enrollment?.status === EnrollmentStatus.ACTIVE ||
      enrollment?.status === EnrollmentStatus.COMPLETED ||
      Boolean(entitlement);

    const modules = course.modules.map((module) => ({
      ...module,
      lessons: module.lessons.map((lesson) => {
        if (hasAccess) return lesson;
        return {
          id: lesson.id,
          moduleId: lesson.moduleId,
          title: lesson.title,
          type: lesson.type,
          durationMinutes: lesson.durationMinutes,
          position: lesson.position,
          xpReward: lesson.xpReward,
          locked: true,
        };
      }),
    }));

    return { ...course, modules, enrollment, hasAccess };
  }

  async createCourse(dto: CreateCourseDto) {
    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
      select: { id: true },
    });
    if (!category) throw new BadRequestException('The selected category does not exist.');

    try {
      return await this.prisma.course.create({
        data: {
          ...dto,
          prerequisites: dto.prerequisites ?? [],
          pricePaise: dto.pricePaise ?? 0,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A course with this slug already exists.');
      }
      throw error;
    }
  }

  async updateCourse(courseId: string, dto: UpdateCourseDto) {
    const existing = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Course not found.');

    if (dto.categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
        select: { id: true },
      });
      if (!category) throw new BadRequestException('The selected category does not exist.');
    }

    return this.prisma.course.update({ where: { id: courseId }, data: dto });
  }

  async addModule(courseId: string, dto: CreateCourseModuleDto) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true },
    });
    if (!course) throw new NotFoundException('Course not found.');
    return this.prisma.courseModule.create({ data: { courseId, ...dto } });
  }

  async addLesson(moduleId: string, dto: CreateLessonDto) {
    const module = await this.prisma.courseModule.findUnique({
      where: { id: moduleId },
      select: { id: true },
    });
    if (!module) throw new NotFoundException('Course module not found.');

    return this.prisma.lesson.create({
      data: {
        moduleId,
        title: dto.title,
        type: dto.type,
        videoUrl: dto.videoUrl,
        markdownBody: dto.markdownBody,
        ...(dto.interactiveData !== undefined
          ? { interactiveData: dto.interactiveData as Prisma.InputJsonValue }
          : {}),
        durationMinutes: dto.durationMinutes ?? 10,
        position: dto.position,
        xpReward: dto.xpReward ?? 20,
      },
    });
  }

  async addResource(lessonId: string, dto: CreateLearningResourceDto) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { id: true },
    });
    if (!lesson) throw new NotFoundException('Lesson not found.');
    return this.prisma.learningResource.create({ data: { lessonId, ...dto } });
  }

  async enrollStudent(userId: string, courseId: string) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, status: CourseStatus.PUBLISHED },
      select: { id: true, isPremium: true },
    });
    if (!course) throw new NotFoundException('Published course not found.');

    if (course.isPremium) {
      const entitlement = await this.prisma.entitlement.findFirst({
        where: {
          userId,
          status: 'ACTIVE',
          OR: [
            { scopeType: 'ALL_ACCESS' },
            { scopeType: 'COURSE', resourceId: courseId },
          ],
        },
        select: { id: true },
      });
      if (!entitlement) {
        throw new ForbiddenException('An active course purchase or ASTRA Pro subscription is required.');
      }
    }

    return this.prisma.enrollment.upsert({
      where: { userId_courseId: { userId, courseId } },
      update: { status: EnrollmentStatus.ACTIVE, completedAt: null },
      create: { userId, courseId, status: EnrollmentStatus.ACTIVE },
    });
  }

  async listMyEnrollments(userId: string) {
    return this.prisma.enrollment.findMany({
      where: { userId },
      include: {
        course: {
          include: {
            category: { select: { name: true, slug: true } },
            _count: { select: { modules: true } },
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });
  }

  async updateLessonProgress(
    userId: string,
    lessonId: string,
    dto: UpdateLessonProgressDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const lesson = await tx.lesson.findUnique({
        where: { id: lessonId },
        include: { module: { select: { courseId: true } } },
      });
      if (!lesson) throw new NotFoundException('Lesson not found.');

      const courseId = lesson.module.courseId;
      const enrollment = await tx.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
        select: { id: true, status: true, completedAt: true },
      });
      if (
        !enrollment ||
        (enrollment.status !== EnrollmentStatus.ACTIVE &&
          enrollment.status !== EnrollmentStatus.COMPLETED)
      ) {
        throw new BadRequestException('An active course enrollment is required to track lesson progress.');
      }

      const existing = await tx.lessonProgress.findUnique({
        where: { userId_lessonId: { userId, lessonId } },
        select: { timeSpentSec: true },
      });

      const progress = await tx.lessonProgress.upsert({
        where: { userId_lessonId: { userId, lessonId } },
        update: {
          ...(dto.isCompleted !== undefined
            ? {
                isCompleted: dto.isCompleted,
                completedAt: dto.isCompleted ? new Date() : null,
              }
            : {}),
          ...(dto.isBookmarked !== undefined ? { isBookmarked: dto.isBookmarked } : {}),
          ...(dto.personalNotes !== undefined ? { personalNotes: dto.personalNotes } : {}),
          ...(dto.additionalTimeSec !== undefined
            ? { timeSpentSec: { increment: dto.additionalTimeSec } }
            : {}),
        },
        create: {
          userId,
          lessonId,
          courseId,
          isCompleted: dto.isCompleted ?? false,
          completedAt: dto.isCompleted ? new Date() : null,
          isBookmarked: dto.isBookmarked ?? false,
          personalNotes: dto.personalNotes,
          timeSpentSec: dto.additionalTimeSec ?? 0,
        },
      });

      const [totalLessons, completedLessons] = await Promise.all([
        tx.lesson.count({ where: { module: { courseId } } }),
        tx.lessonProgress.count({ where: { userId, courseId, isCompleted: true } }),
      ]);

      const percentage =
        totalLessons > 0
          ? Number(((completedLessons / totalLessons) * 100).toFixed(2))
          : 0;
      const courseCompleted = totalLessons > 0 && completedLessons >= totalLessons;

      await tx.enrollment.update({
        where: { userId_courseId: { userId, courseId } },
        data: {
          progressPercent: percentage,
          ...(courseCompleted
            ? { status: EnrollmentStatus.COMPLETED, completedAt: enrollment.completedAt ?? new Date() }
            : enrollment.status === EnrollmentStatus.COMPLETED
              ? { status: EnrollmentStatus.ACTIVE, completedAt: null }
              : {}),
        },
      });

      if (courseCompleted) {
        await tx.certificate.upsert({
          where: { userId_courseId: { userId, courseId } },
          update: { revokedAt: null },
          create: {
            userId,
            courseId,
            certificateCode: `ASTRA-${randomUUID().slice(0, 8).toUpperCase()}`,
          },
        });
      }

      return {
        progress,
        courseProgressPercent: percentage,
        courseCompleted,
        previousTimeSpentSec: existing?.timeSpentSec ?? 0,
      };
    });
  }
}