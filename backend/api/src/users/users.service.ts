import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, GlobalRole, UserStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { UpdateMyUserDto } from './dto/update-my-user.dto.js';
import { ListUsersQueryDto } from './dto/list-users-query.dto.js';

const USER_SAFE_SELECT = {
  id: true,
  email: true,
  username: true,
  fullName: true,
  avatarUrl: true,
  role: true,
  status: true,
  emailVerifiedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_SAFE_SELECT,
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    return user;
  }

  async updateMyProfile(userId: string, dto: UpdateMyUserDto) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'At least one profile field must be provided.',
      );
    }

    const data: Prisma.UserUpdateInput = {
      ...(dto.fullName !== undefined
        ? { fullName: dto.fullName.trim() }
        : {}),
      ...(dto.username !== undefined
        ? { username: dto.username.trim().toLowerCase() }
        : {}),
      ...(dto.avatarUrl !== undefined
        ? { avatarUrl: dto.avatarUrl }
        : {}),
    };

    if (
      dto.fullName !== undefined &&
      dto.fullName.trim().length < 2
    ) {
      throw new BadRequestException(
        'Full name must contain at least 2 non-whitespace characters.',
      );
    }

    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data,
        select: USER_SAFE_SELECT,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'That username is already in use.',
        );
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('User not found.');
      }

      throw error;
    }
  }

  async listUsers(query: ListUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.q?.trim();

    const conditions: Prisma.UserWhereInput[] = [];

    if (query.status) {
      conditions.push({ status: query.status });
    } else {
      conditions.push({ deletedAt: null });
    }

    if (query.role) {
      conditions.push({ role: query.role });
    }

    if (search) {
      conditions.push({
        OR: [
          { email: { contains: search, mode: 'insensitive' } },
          { username: { contains: search, mode: 'insensitive' } },
          { fullName: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.UserWhereInput = {
      AND: conditions,
    };

    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    const orderBy = {
      [sortBy]: sortOrder,
    } as Prisma.UserOrderByWithRelationInput;

    const [total, items] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        select: USER_SAFE_SELECT,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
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

  async getUserById(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...USER_SAFE_SELECT,
        deletedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    return user;
  }

  async updateUserStatus(
    targetUserId: string,
    actorUserId: string,
    status: UserStatus,
  ) {
    if (targetUserId === actorUserId) {
      throw new BadRequestException(
        'Administrators cannot change their own account status through this endpoint.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: targetUserId },
        select: {
          id: true,
          role: true,
          status: true,
        },
      });

      if (!existing) {
        throw new NotFoundException('User not found.');
      }

      if (
        existing.role === GlobalRole.SUPER_ADMIN &&
        existing.status === UserStatus.ACTIVE &&
        status !== UserStatus.ACTIVE
      ) {
        const activeSuperAdmins = await tx.user.count({
          where: {
            role: GlobalRole.SUPER_ADMIN,
            status: UserStatus.ACTIVE,
            deletedAt: null,
          },
        });

        if (activeSuperAdmins <= 1) {
          throw new ConflictException(
            'The last active super administrator cannot be suspended or deleted.',
          );
        }
      }

      if (existing.status === status) {
        return tx.user.findUnique({
          where: { id: targetUserId },
          select: USER_SAFE_SELECT,
        });
      }

      const now = new Date();

      const updated = await tx.user.update({
        where: { id: targetUserId },
        data: {
          status,
          deletedAt:
            status === UserStatus.DELETED ? now : null,
        },
        select: USER_SAFE_SELECT,
      });

      await tx.auditLog.create({
        data: {
          actorId: actorUserId,
          action: 'USER_STATUS_UPDATED',
          entityType: 'User',
          entityId: targetUserId,
          metadata: {
            previousStatus: existing.status,
            newStatus: status,
          },
        },
      });

      // Revoke all refresh sessions when an account is disabled.
      if (
        status === UserStatus.SUSPENDED ||
        status === UserStatus.DELETED
      ) {
        await tx.refreshToken.updateMany({
          where: {
            userId: targetUserId,
            revokedAt: null,
          },
          data: {
            revokedAt: now,
          },
        });
      }

      return updated;
    });
  }
}