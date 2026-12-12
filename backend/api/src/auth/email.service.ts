import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly config: ConfigService) {}

  async sendVerificationEmail(
    email: string,
    verificationUrl: string,
  ): Promise<void> {
    const environment =
      this.config.get<string>('NODE_ENV') ?? 'development';

    if (environment === 'production') {
      throw new ServiceUnavailableException(
        'Production email provider is not configured.',
      );
    }

    this.logger.log(
      `[DEVELOPMENT ONLY] Verification link for ${email}: ${verificationUrl}`,
    );
  }

  async sendPasswordResetEmail(
    email: string,
    resetUrl: string,
  ): Promise<void> {
    const environment =
      this.config.get<string>('NODE_ENV') ?? 'development';

    if (environment === 'production') {
      throw new ServiceUnavailableException(
        'Production email provider is not configured.',
      );
    }

    this.logger.log(
      `[DEVELOPMENT ONLY] Password reset link for ${email}: ${resetUrl}`,
    );
  }
}