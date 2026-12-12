import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InstitutionRole } from '@prisma/client';
import { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service.js';
import { INSTITUTION_ROLES_KEY } from '../decorators/institution-roles.decorator.js';

interface InstitutionRequest extends Request {
  user?: {
    id: string;
  };
  params: Request['params'] & {
    institutionId?: string;
  };
}

@Injectable()
export class InstitutionMemberGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles =
      this.reflector.getAllAndOverride<InstitutionRole[]>(
        INSTITUTION_ROLES_KEY,
        [context.getHandler(), context.getClass()],
      );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request =
      context.switchToHttp().getRequest<InstitutionRequest>();

    const user = request.user;

    if (!user?.id) {
      throw new UnauthorizedException('Authentication required.');
    }

    const institutionId = request.params?.institutionId;

    if (!institutionId) {
      throw new BadRequestException(
        'Institution ID is required in the route parameters.',
      );
    }

    const membership = await this.prisma.institutionMember.findUnique({
      where: {
        userId: user.id,
      },
      select: {
        institutionId: true,
        role: true,
      },
    });

    if (!membership) {
      throw new ForbiddenException(
        'You do not belong to an institution.',
      );
    }

    if (membership.institutionId !== institutionId) {
      throw new ForbiddenException(
        'You cannot access this institution.',
      );
    }

    if (!requiredRoles.includes(membership.role)) {
      throw new ForbiddenException(
        'Your institution role does not permit this action.',
      );
    }

    return true;
  }
}