import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, User } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { PasswordService } from './password.service.js';

type AuthUser = Pick<
  User,
  'id' | 'email' | 'username' | 'fullName' |
  'role' | 'status' | 'emailVerifiedAt'
>;

interface RefreshPayload {
  sub: string;
  jti: string;
  tokenType: 'refresh';
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function durationToSeconds(value: string): number {
  const match = /^(\d+)(s|m|h|d)$/.exec(value);

  if (!match) {
    throw new Error('Invalid JWT_ACCESS_TTL. Use values such as 15m or 1h.');
  }

  const amount = Number(match[1]);
  const unit = match[2];

  const multiplier: Record<string, number> = {
    s: 1,
    m: 60,
    h: 3600,
    d: 86400,
  };

  return amount * multiplier[unit];
}

@Injectable()
export class AuthService {
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlSeconds: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly passwords: PasswordService,
    config: ConfigService,
  ) {
    this.accessSecret = config.getOrThrow<string>('JWT_ACCESS_SECRET');
    this.refreshSecret = config.getOrThrow<string>('JWT_REFRESH_SECRET');

    this.accessTtlSeconds = durationToSeconds(
      config.get<string>('JWT_ACCESS_TTL') ?? '15m',
    );

    const refreshDays = Number(
      config.get<string>('JWT_REFRESH_TTL_DAYS') ?? '30',
    );

    if (!Number.isInteger(refreshDays) || refreshDays < 1 || refreshDays > 90) {
      throw new Error('JWT_REFRESH_TTL_DAYS must be between 1 and 90.');
    }

    this.refreshTtlSeconds = refreshDays * 86400;
  }

  private async issueTokenPair(
    user: AuthUser,
    tx: Prisma.TransactionClient,
  ) {
    const refreshId = randomUUID();

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(
        { sub: user.id, role: user.role, tokenType: 'access' },
        {
          secret: this.accessSecret,
          expiresIn: this.accessTtlSeconds,
          algorithm: 'HS256',
        },
      ),
      this.jwt.signAsync(
        { sub: user.id, jti: refreshId, tokenType: 'refresh' },
        {
          secret: this.refreshSecret,
          expiresIn: this.refreshTtlSeconds,
          algorithm: 'HS256',
        },
      ),
    ]);

    await tx.refreshToken.create({
      data: {
        id: refreshId,
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + this.refreshTtlSeconds * 1000),
      },
    });

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.accessTtlSeconds,
      user,
    };
  }

  async register(dto: RegisterDto) {
    if (!dto.acceptedTerms || !dto.acceptedPrivacy) {
      throw new BadRequestException(
        'You must accept the Terms of Service and Privacy Policy.',
      );
    }

    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim().toLowerCase();
    const passwordHash = await this.passwords.hash(dto.password);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            username,
            passwordHash,
            fullName: dto.fullName.trim(),
            termsAcceptedAt: new Date(),
            privacyAcceptedAt: new Date(),
          },
          select: {
            id: true,
            email: true,
            username: true,
            fullName: true,
            role: true,
            status: true,
            emailVerifiedAt: true,
          },
        });

        return this.issueTokenPair(user, tx);
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An account with this email or username already exists.',
        );
      }

      throw error;
    }
  }

  async login(dto: LoginDto) {
    const identifier = dto.identifier.trim().toLowerCase();

    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { username: identifier },
        ],
      },
    });

    if (!user || !(await this.passwords.verify(user.passwordHash, dto.password))) {
      throw new UnauthorizedException('Invalid email/username or password.');
    }

    if (user.status !== 'ACTIVE' || user.deletedAt !== null) {
      throw new UnauthorizedException('This account is not available.');
    }

    const safeUser: AuthUser = {
      id: user.id,
      email: user.email,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt,
    };

    return this.prisma.$transaction((tx) =>
      this.issueTokenPair(safeUser, tx),
    );
  }

  async refresh(refreshToken: string) {
    let payload: RefreshPayload;

    try {
      payload = await this.jwt.verifyAsync<RefreshPayload>(refreshToken, {
        secret: this.refreshSecret,
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    if (
      payload.tokenType !== 'refresh' ||
      !payload.sub ||
      !payload.jti
    ) {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(refreshToken) },
      include: { user: true },
    });

    if (
      !stored ||
      stored.id !== payload.jti ||
      stored.userId !== payload.sub
    ) {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    if (stored.revokedAt) {
      // Reuse of a previously rotated token revokes active sessions.
      await this.prisma.refreshToken.updateMany({
        where: {
          userId: stored.userId,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });

      throw new UnauthorizedException(
        'Refresh token reuse detected. Please log in again.',
      );
    }

    const now = new Date();

    if (stored.expiresAt <= now) {
      throw new UnauthorizedException('Refresh token expired.');
    }

    const user = stored.user;

    if (user.status !== 'ACTIVE' || user.deletedAt !== null) {
      throw new UnauthorizedException('This account is not available.');
    }

    const safeUser: AuthUser = {
      id: user.id,
      email: user.email,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt,
    };

    const result = await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshToken.updateMany({
        where: {
          id: stored.id,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: { revokedAt: now },
      });

      if (revoked.count !== 1) {
        return null;
      }

      return this.issueTokenPair(safeUser, tx);
    });

    if (!result) {
      await this.prisma.refreshToken.updateMany({
        where: {
          userId: stored.userId,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });

      throw new UnauthorizedException(
        'Refresh token already used. Please log in again.',
      );
    }

    return result;
  }

  async logout(refreshToken: string) {
    await this.prisma.refreshToken.updateMany({
      where: {
        tokenHash: hashToken(refreshToken),
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });

    return { success: true };
  }
}