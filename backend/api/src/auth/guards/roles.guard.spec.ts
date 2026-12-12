import {
  ForbiddenException,
  UnauthorizedException,
  ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GlobalRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RolesGuard } from './roles.guard.js';

function createContext(request: {
  user?: { id: string; role: GlobalRole };
}): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => class TestController {},
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: {
    getAllAndOverride: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    reflector = {
      getAllAndOverride: vi.fn().mockReturnValue([
        GlobalRole.SUPER_ADMIN,
      ]),
    };

    guard = new RolesGuard(reflector as unknown as Reflector);
  });

  it('allows access when no roles are required', () => {
    reflector.getAllAndOverride.mockReturnValueOnce(undefined);

    expect(guard.canActivate(createContext({}))).toBe(true);
  });

  it('rejects unauthenticated requests', () => {
    expect(() =>
      guard.canActivate(createContext({})),
    ).toThrow(UnauthorizedException);
  });

  it('rejects users without the required global role', () => {
    const context = createContext({
      user: {
        id: 'student-1',
        role: GlobalRole.STUDENT,
      },
    });

    expect(() => guard.canActivate(context)).toThrow(
      ForbiddenException,
    );
  });

  it('allows users with the required global role', () => {
    const context = createContext({
      user: {
        id: 'admin-1',
        role: GlobalRole.SUPER_ADMIN,
      },
    });

    expect(guard.canActivate(context)).toBe(true);
  });
});