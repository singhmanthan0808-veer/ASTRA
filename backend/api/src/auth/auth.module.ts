import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { JwtStrategy } from './jwt.strategy.js';
import { PasswordService } from './password.service.js';
import { RolesGuard } from './guards/roles.guard.js';
import { InstitutionMemberGuard } from './guards/institution-member.guard.js';
import { EmailService } from './email.service.js';
import { EmailVerificationService } from './email-verification.service.js';
import { PasswordRecoveryService } from './password-recovery.service.js';

@Module({
  imports: [
    PrismaModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({}),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordService,
    JwtStrategy,
    JwtAuthGuard,
    RolesGuard,
    InstitutionMemberGuard,
    EmailService,
    EmailVerificationService,
    PasswordRecoveryService,
  ],
  exports: [
    AuthService,
    PassportModule,
    JwtAuthGuard,
    RolesGuard,
    InstitutionMemberGuard,
    EmailVerificationService,
    PasswordRecoveryService,
  ],
})
export class AuthModule {}