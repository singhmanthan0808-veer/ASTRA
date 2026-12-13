import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { UpdateStudentProfileDto } from './dto/update-student-profile.dto.js';

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyProfile(userId: string) {
    return this.prisma.studentProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        userId: true,
        educationStage: true,
        academicBranch: true,
        academicYear: true,
        interests: true,
        primaryObjectives: true,
        skillLevel: true,
        preferredPace: true,
        updatedAt: true,
      },
    });
  }

  async updateMyProfile(
    userId: string,
    dto: UpdateStudentProfileDto,
  ) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('Provide at least one profile field to update.');
    }

    const data = {
      educationStage:
        dto.educationStage === undefined
          ? undefined
          : this.normalizeNullableString(dto.educationStage),

      academicBranch:
        dto.academicBranch === undefined
          ? undefined
          : this.normalizeNullableString(dto.academicBranch),

      academicYear: dto.academicYear,

      interests: dto.interests === undefined
        ? undefined
        : this.normalizeStringArray(dto.interests),

      primaryObjectives: dto.primaryObjectives === undefined
        ? undefined
        : this.normalizeStringArray(dto.primaryObjectives),

      skillLevel: dto.skillLevel,

      preferredPace: dto.preferredPace === undefined
        ? undefined
        : dto.preferredPace.trim().toUpperCase(),
    };

    return this.prisma.studentProfile.upsert({
      where: { userId },
      create: {
        userId,
        ...data,
      },
      update: data,
      select: {
        id: true,
        userId: true,
        educationStage: true,
        academicBranch: true,
        academicYear: true,
        interests: true,
        primaryObjectives: true,
        skillLevel: true,
        preferredPace: true,
        updatedAt: true,
      },
    });
  }

  private normalizeNullableString(
    value: string | null,
  ): string | null {
    if (value === null) return null;

    const normalized = value.trim();
    return normalized.length > 0 ? normalized : null;
  }

  private normalizeStringArray(values: string[]): string[] {
    return [...new Set(
      values
        .map((value) => value.trim())
        .filter((value) => value.length > 0),
    )];
  }
}
