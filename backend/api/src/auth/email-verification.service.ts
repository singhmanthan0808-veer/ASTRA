import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmailService } from './email.service.js';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class EmailVerificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly config: ConfigService,
  ) {}

  async sendForUser(userId: string, email: string): Promise<void> {
    const rawToken = randomBytes(32).toString('base64url');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    await this.prisma.$transaction(async (tx) => {
      // Invalidate earlier outstanding verification links.
      await tx.emailVerificationToken.updateMany({
        where: {
          userId,
          usedAt: null,
        },
        data: {
          usedAt: now,
        },
      });

      await tx.emailVerificationToken.create({
        data: {
          userId,
          tokenHash: hashToken(rawToken),
          expiresAt,
        },
      });
    });

    const webUrl = (
      this.config.get<string>('WEB_APP_URL') ??
      'http://localhost:3000'
    ).replace(/\/+$/, '');

    const verificationUrl =
      `${webUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;

    await this.emailService.sendVerificationEmail(email, verificationUrl);
  }

  async resend(emailInput: string) {
    const email = emailInput.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        status: true,
        deletedAt: true,
        emailVerifiedAt: true,
      },
    });

    // Do not reveal whether an account exists or is already verified.
    if (
      user &&
      user.status === 'ACTIVE' &&
      !user.deletedAt &&
      !user.emailVerifiedAt
    ) {
      await this.sendForUser(user.id, user.email);
    }

    return {
      message:
        'If the account exists and requires verification, a verification link has been sent.',
    };
  }

  async verify(rawToken: string) {
    const tokenHash = hashToken(rawToken);
    const now = new Date();

    const record = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            status: true,
            deletedAt: true,
            emailVerifiedAt: true,
          },
        },
      },
    });

    if (
      !record ||
      record.usedAt ||
      record.expiresAt <= now
    ) {
      throw new BadRequestException(
        'Verification link is invalid or expired.',
      );
    }

    if (
      record.user.status !== 'ACTIVE' ||
      record.user.deletedAt
    ) {
      throw new BadRequestException(
        'This account cannot be verified.',
      );
    }

    if (record.user.emailVerifiedAt) {
      return {
        success: true,
        message: 'Email address is already verified.',
      };
    }

    await this.prisma.$transaction(async (tx) => {
      // Conditional update prevents simultaneous reuse of the same token.
      const consumed = await tx.emailVerificationToken.updateMany({
        where: {
          id: record.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          usedAt: now,
        },
      });

      if (consumed.count !== 1) {
        throw new BadRequestException(
          'Verification link is invalid or expired.',
        );
      }

      await tx.user.update({
        where: { id: record.user.id },
        data: {
          emailVerifiedAt: now,
        },
      });

      // Invalidate all remaining verification tokens for this account.
      await tx.emailVerificationToken.updateMany({
        where: {
          userId: record.user.id,
          usedAt: null,
        },
        data: {
          usedAt: now,
        },
      });
    });

    return {
      success: true,
      message: 'Email address verified successfully.',
    };
  }
}