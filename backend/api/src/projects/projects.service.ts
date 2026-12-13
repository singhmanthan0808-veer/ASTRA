import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProjectSubmissionStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CreateProjectDto,
  ProjectFilterDto,
  SubmitProjectDto,
  UpsertPortfolioDto,
} from './dto/projects.dto.js';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async listProjects(query: ProjectFilterDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();

    const where: Prisma.ProjectWhereInput = {
      isPublished: true,
      ...(query.difficulty ? { difficulty: query.difficulty } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { title: 'asc' },
      }),
      this.prisma.project.count({ where }),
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

  async getProjectBySlug(slug: string) {
    const project = await this.prisma.project.findFirst({
      where: { slug, isPublished: true },
    });

    if (!project) {
      throw new NotFoundException('Project not found.');
    }

    return project;
  }

  async createProject(dto: CreateProjectDto) {
    try {
      return await this.prisma.project.create({
        data: {
          title: dto.title.trim(),
          slug: dto.slug,
          description: dto.description.trim(),
          difficulty: dto.difficulty,
          roadmapSteps: dto.roadmapSteps as Prisma.InputJsonValue,
          isPremium: dto.isPremium ?? false,
          isPublished: dto.isPublished ?? false,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A project with that slug already exists.');
      }
      throw error;
    }
  }

  async submitProject(
    userId: string,
    projectId: string,
    dto: SubmitProjectDto,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, isPublished: true },
      select: { id: true },
    });

    if (!project) {
      throw new NotFoundException('Published project not found.');
    }

    return this.prisma.projectSubmission.create({
      data: {
        userId,
        projectId,
        githubRepoUrl: dto.githubRepoUrl ?? null,
        liveDemoUrl: dto.liveDemoUrl ?? null,
        notes: dto.notes?.trim() || null,
        status: ProjectSubmissionStatus.SUBMITTED,
        submittedAt: new Date(),
      },
    });
  }

  async listMySubmissions(userId: string) {
    return this.prisma.projectSubmission.findMany({
      where: { userId },
      include: {
        project: {
          select: {
            id: true,
            title: true,
            slug: true,
            difficulty: true,
          },
        },
        evaluations: {
          orderBy: { evaluatedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getMyPortfolio(userId: string) {
    return this.prisma.portfolio.findUnique({
      where: { userId },
      include: {
        projects: {
          orderBy: { position: 'asc' },
          include: { project: true },
        },
      },
    });
  }

  async getPublicPortfolio(slug: string) {
    const portfolio = await this.prisma.portfolio.findFirst({
      where: { slug, isPublic: true },
      include: {
        user: {
          select: {
            fullName: true,
            username: true,
            avatarUrl: true,
          },
        },
        projects: {
          orderBy: { position: 'asc' },
          include: { project: true },
        },
      },
    });

    if (!portfolio) {
      throw new NotFoundException('Public portfolio not found.');
    }

    return {
      ...portfolio,
      projects: portfolio.projects.filter((item) => item.project.isPublished),
    };
  }

  async upsertMyPortfolio(userId: string, dto: UpsertPortfolioDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const portfolio = await tx.portfolio.upsert({
          where: { userId },
          update: {
            slug: dto.slug,
            ...(dto.headline !== undefined ? { headline: dto.headline } : {}),
            ...(dto.bio !== undefined ? { bio: dto.bio } : {}),
            ...(dto.isPublic !== undefined ? { isPublic: dto.isPublic } : {}),
          },
          create: {
            userId,
            slug: dto.slug,
            headline: dto.headline ?? null,
            bio: dto.bio ?? null,
            isPublic: dto.isPublic ?? true,
          },
        });

        if (dto.projectIds !== undefined) {
          const projectIds = [...new Set(dto.projectIds)];
          const publishedProjectCount = projectIds.length === 0
            ? 0
            : await tx.project.count({
                where: {
                  id: { in: projectIds },
                  isPublished: true,
                },
              });

          if (publishedProjectCount !== projectIds.length) {
            throw new BadRequestException(
              'Every featured project must exist and be published.',
            );
          }

          await tx.portfolioProject.deleteMany({
            where: { portfolioId: portfolio.id },
          });

          if (projectIds.length > 0) {
            await tx.portfolioProject.createMany({
              data: projectIds.map((projectId, index) => ({
                portfolioId: portfolio.id,
                projectId,
                position: index + 1,
              })),
            });
          }
        }

        return tx.portfolio.findUnique({
          where: { userId },
          include: {
            projects: {
              orderBy: { position: 'asc' },
              include: { project: true },
            },
          },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('That portfolio slug is already in use.');
      }
      throw error;
    }
  }
}