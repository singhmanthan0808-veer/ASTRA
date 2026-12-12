import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { PasswordService } from './password.service.js';
import { EmailService } from './email.service.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class PasswordRecoveryService {
  private readonly logger = new Logger(PasswordRecoveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly emailService: EmailService,
    private readonly config: ConfigService,
  ) {}

  async forgotPassword(emailInput: string) {
    const email = emailInput.trim().toLowerCase();

    const genericResponse = {
      message:
        'If an account exists with this email, password reset instructions will be sent.',
    };

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        status: true,
        deletedAt: true,
      },
    });

    // Return the same response for unknown, inactive and deleted accounts.
    if (
      !user ||
      user.status !== 'ACTIVE' ||
      user.deletedAt !== null
    ) {
      return genericResponse;
    }

    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = hashToken(rawToken);

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);

    // Invalidate previous outstanding reset tokens and create
    // the new token in one database transaction.
    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: {
          userId: user.id,
          usedAt: null,
        },
        data: {
          usedAt: now,
        },
      });

      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });
    });

    const webUrl = (
      this.config.get<string>('WEB_APP_URL') ??
      'http://localhost:3000'
    ).replace(/\/+$/, '');

    const resetUrl =
      `${webUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

    try {
      await this.emailService.sendPasswordResetEmail(
        user.email,
        resetUrl,
      );
    } catch {
      // Never disclose account existence through an email delivery error.
      this.logger.error(
        'Password reset email delivery failed. Check email-provider configuration.',
      );
    }

    return genericResponse;
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = hashToken(dto.token);
    const now = new Date();

    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            status: true,
            deletedAt: true,
          },
        },
      },
    });

    if (
      !record ||
      record.usedAt !== null ||
      record.expiresAt <= now
    ) {
      throw new BadRequestException(
        'Password reset link is invalid or expired.',
      );
    }

    if (
      record.user.status !== 'ACTIVE' ||
      record.user.deletedAt !== null
    ) {
      throw new BadRequestException(
        'This account cannot reset its password.',
      );
    }

    const passwordHash = await this.passwords.hash(dto.newPassword);

    await this.prisma.$transaction(async (tx) => {
      // Consume the token conditionally to prevent simultaneous reuse.
      const consumed = await tx.passwordResetToken.updateMany({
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
          'Password reset link is invalid or expired.',
        );
      }

      // Update the password.
      await tx.user.update({
        where: { id: record.user.id },
        data: { passwordHash },
      });

      // Invalidate every other outstanding reset token.
      await tx.passwordResetToken.updateMany({
        where: {
          userId: record.user.id,
          usedAt: null,
        },
        data: {
          usedAt: now,
        },
      });

      // Revoke all active refresh sessions.
      await tx.refreshToken.updateMany({
        where: {
          userId: record.user.id,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });
    });

    return {
      success: true,
      message:
        'Password reset successfully. Please log in with your new password.',
    };
  }
}