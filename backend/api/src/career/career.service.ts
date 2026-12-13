import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CreateResumeDto,
  UpdateResumeDto,
  UpsertProfessionalProfileDto,
} from './dto/career.dto.js';

@Injectable()
export class CareerService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfessionalProfile(userId: string) {
    const [profile, latestLinkedIn, latestGitHub] = await Promise.all([
      this.prisma.professionalProfile.findUnique({ where: { userId } }),
      this.prisma.linkedInAnalysis.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.gitHubProfileAnalysis.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return { profile, latestLinkedIn, latestGitHub };
  }

  async upsertProfessionalProfile(
    userId: string,
    dto: UpsertProfessionalProfileDto,
  ) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('At least one profile field is required.');
    }

    return this.prisma.professionalProfile.upsert({
      where: { userId },
      update: {
        ...(dto.linkedinUrl !== undefined ? { linkedinUrl: dto.linkedinUrl } : {}),
        ...(dto.githubUsername !== undefined
          ? { githubUsername: dto.githubUsername.trim() }
          : {}),
      },
      create: {
        userId,
        linkedinUrl: dto.linkedinUrl,
        githubUsername: dto.githubUsername?.trim(),
      },
    });
  }

  async listResumes(userId: string) {
    return this.prisma.resume.findMany({
      where: { userId },
      include: {
        analyses: {
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async createResume(userId: string, dto: CreateResumeDto) {
    return this.prisma.resume.create({
      data: {
        userId,
        title: dto.title.trim(),
        structuredData: dto.structuredData as Prisma.InputJsonValue,
      },
    });
  }

  async updateResume(userId: string, resumeId: string, dto: UpdateResumeDto) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('At least one resume field is required.');
    }

    const existing = await this.prisma.resume.findFirst({
      where: { id: resumeId, userId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Resume not found.');

    return this.prisma.resume.update({
      where: { id: resumeId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.structuredData !== undefined
          ? { structuredData: dto.structuredData as Prisma.InputJsonValue }
          : {}),
      },
    });
  }

  async deleteResume(userId: string, resumeId: string) {
    const existing = await this.prisma.resume.findFirst({
      where: { id: resumeId, userId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Resume not found.');

    await this.prisma.resume.delete({ where: { id: resumeId } });
    return { deleted: true, id: resumeId };
  }
}