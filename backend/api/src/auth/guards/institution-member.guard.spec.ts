import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
  ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InstitutionRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { InstitutionMemberGuard } from './institution-member.guard.js';

const institutionId = '11111111-1111-4111-8111-111111111111';
const anotherInstitutionId = '22222222-2222-4222-8222-222222222222';

function createContext(request: {
  user?: { id: string };
  params?: { institutionId?: string };
}): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => class TestController {},
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('InstitutionMemberGuard', () => {
  let guard: InstitutionMemberGuard;
  let reflector: {
    getAllAndOverride: ReturnType<typeof vi.fn>;
  };
  let prismaMock: {
    institutionMember: {
      findUnique: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(() => {
    reflector = {
      getAllAndOverride: vi.fn().mockReturnValue([
        InstitutionRole.FACULTY,
        InstitutionRole.ADMIN,
      ]),
    };

    prismaMock = {
      institutionMember: {
        findUnique: vi.fn().mockResolvedValue({
          institutionId,
          role: InstitutionRole.FACULTY,
        }),
      },
    };

    guard = new InstitutionMemberGuard(
      reflector as unknown as Reflector,
      prismaMock as unknown as PrismaService,
    );
  });

  it('allows access when no institution roles are required', async () => {
    reflector.getAllAndOverride.mockReturnValueOnce(undefined);

    await expect(
      guard.canActivate(createContext({})),
    ).resolves.toBe(true);

    expect(
      prismaMock.institutionMember.findUnique,
    ).not.toHaveBeenCalled();
  });

  it('rejects unauthenticated requests', async () => {
    await expect(
      guard.canActivate(
        createContext({ params: { institutionId } }),
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects requests without an institution ID', async () => {
    await expect(
      guard.canActivate(
        createContext({ user: { id: 'user-1' } }),
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects users without institution membership', async () => {
    prismaMock.institutionMember.findUnique.mockResolvedValue(null);

    await expect(
      guard.canActivate(
        createContext({
          user: { id: 'user-1' },
          params: { institutionId },
        }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects access to another institution', async () => {
    await expect(
      guard.canActivate(
        createContext({
          user: { id: 'user-1' },
          params: { institutionId: anotherInstitutionId },
        }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects institution students from faculty-only routes', async () => {
    prismaMock.institutionMember.findUnique.mockResolvedValue({
      institutionId,
      role: InstitutionRole.STUDENT,
    });

    await expect(
      guard.canActivate(
        createContext({
          user: { id: 'student-1' },
          params: { institutionId },
        }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows institution faculty with the required role', async () => {
    await expect(
      guard.canActivate(
        createContext({
          user: { id: 'faculty-1' },
          params: { institutionId },
        }),
      ),
    ).resolves.toBe(true);
  });

  it('allows institution admins when the route permits admins', async () => {
    prismaMock.institutionMember.findUnique.mockResolvedValue({
      institutionId,
      role: InstitutionRole.ADMIN,
    });

    await expect(
      guard.canActivate(
        createContext({
          user: { id: 'admin-1' },
          params: { institutionId },
        }),
      ),
    ).resolves.toBe(true);
  });

  it('looks up membership using the authenticated user ID', async () => {
    await guard.canActivate(
      createContext({
        user: { id: 'faculty-1' },
        params: { institutionId },
      }),
    );

    expect(
      prismaMock.institutionMember.findUnique,
    ).toHaveBeenCalledWith({
      where: { userId: 'faculty-1' },
      select: {
        institutionId: true,
        role: true,
      },
    });
  });
});