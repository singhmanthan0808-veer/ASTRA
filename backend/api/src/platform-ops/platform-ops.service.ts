import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  GlobalRole,
  InstitutionRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  AddInstitutionMemberDto,
  CreateInstitutionDto,
  CreateSupportTicketDto,
  RegisterDeviceTokenDto,
  RegisterMediaFileDto,
  ReplySupportTicketDto,
  UpdateTicketStatusDto,
} from './dto/platform-ops.dto.js';

@Injectable()
export class PlatformOpsService {
  constructor(private readonly prisma: PrismaService) {}

  // Media metadata only. The actual binary upload is handled by the storage integration.
  async registerFile(userId: string, dto: RegisterMediaFileDto) {
    const requiredPrefix = `users/${userId}/`;
    if (!dto.objectKey.startsWith(requiredPrefix)) {
      throw new ForbiddenException('The file object key must be scoped to the authenticated user.');
    }

    const file = await this.prisma.mediaFile.create({
      data: {
        userId,
        fileName: dto.fileName,
        mimeType: dto.mimeType,
        sizeBytes: BigInt(dto.sizeBytes),
        bucket: dto.bucket,
        objectKey: dto.objectKey,
        publicUrl: dto.publicUrl,
        // Registration does not prove that the object exists in storage.
        uploadStatus: 'PENDING',
      },
    });

    return { ...file, sizeBytes: Number(file.sizeBytes) };
  }

  async listMyFiles(userId: string) {
    const files = await this.prisma.mediaFile.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return files.map((file) => ({ ...file, sizeBytes: Number(file.sizeBytes) }));
  }

  // Notifications and device tokens.
  async listNotifications(userId: string) {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);

    return { items, unreadCount };
  }

  async markNotificationRead(userId: string, notificationId: string) {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Notification not found.');

    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { readAt: new Date() },
    });
  }

  async registerDeviceToken(userId: string, dto: RegisterDeviceTokenDto) {
    return this.prisma.deviceToken.upsert({
      where: { token: dto.token },
      update: { userId, platform: dto.platform },
      create: { userId, token: dto.token, platform: dto.platform },
    });
  }

  // Support tickets.
  async createTicket(userId: string, dto: CreateSupportTicketDto) {
    return this.prisma.supportTicket.create({
      data: {
        userId,
        category: dto.category.trim(),
        subject: dto.subject.trim(),
        messages: {
          create: {
            senderType: 'USER',
            message: dto.message.trim(),
          },
        },
      },
      include: { messages: true },
    });
  }

  async listTickets(userId: string, role: GlobalRole) {
    const isSuperAdmin = role === GlobalRole.SUPER_ADMIN;
    return this.prisma.supportTicket.findMany({
      where: isSuperAdmin ? {} : { userId },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async replyTicket(
    userId: string,
    role: GlobalRole,
    ticketId: string,
    dto: ReplySupportTicketDto,
  ) {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
      select: { id: true, userId: true },
    });
    if (!ticket) throw new NotFoundException('Support ticket not found.');

    const isSuperAdmin = role === GlobalRole.SUPER_ADMIN;
    if (!isSuperAdmin && ticket.userId !== userId) {
      throw new ForbiddenException('Cannot reply to another user ticket.');
    }

    const message = await this.prisma.supportMessage.create({
      data: {
        ticketId,
        senderType: isSuperAdmin ? 'ADMIN' : 'USER',
        message: dto.message.trim(),
      },
    });

    await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: { updatedAt: new Date() },
    });

    return message;
  }

  async updateTicketStatus(ticketId: string, dto: UpdateTicketStatusDto) {
    const existing = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Support ticket not found.');

    return this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: { status: dto.status },
    });
  }

  // Institutions.
  async listInstitutions() {
    return this.prisma.institution.findMany({
      include: { _count: { select: { members: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async createInstitution(dto: CreateInstitutionDto) {
    return this.prisma.institution.create({
      data: {
        name: dto.name.trim(),
        code: dto.code.trim().toUpperCase(),
        domain: dto.domain?.trim().toLowerCase(),
      },
    });
  }

  private async assertInstitutionMembership(
    institutionId: string,
    userId: string,
    allowedRoles: InstitutionRole[],
  ) {
    const membership = await this.prisma.institutionMember.findUnique({
      where: { userId },
      select: { institutionId: true, role: true },
    });

    if (
      !membership ||
      membership.institutionId !== institutionId ||
      !allowedRoles.includes(membership.role)
    ) {
      throw new ForbiddenException('You do not have access to this institution.');
    }

    return membership;
  }

  async listInstitutionMembers(
    institutionId: string,
    actorUserId: string,
    actorRole: GlobalRole,
  ) {
    if (actorRole !== GlobalRole.SUPER_ADMIN) {
      if (actorRole === GlobalRole.INSTITUTION_ADMIN) {
        await this.assertInstitutionMembership(institutionId, actorUserId, [InstitutionRole.ADMIN]);
      } else if (actorRole === GlobalRole.FACULTY) {
        await this.assertInstitutionMembership(institutionId, actorUserId, [
          InstitutionRole.FACULTY,
          InstitutionRole.ADMIN,
        ]);
      } else {
        throw new ForbiddenException('Institution staff access is required.');
      }
    }

    return this.prisma.institutionMember.findMany({
      where: { institutionId },
      include: {
        user: { select: { id: true, fullName: true, email: true, username: true } },
      },
      orderBy: { joinedAt: 'desc' },
    });
  }

  async addInstitutionMember(
    institutionId: string,
    actorUserId: string,
    actorRole: GlobalRole,
    dto: AddInstitutionMemberDto,
  ) {
    if (actorRole !== GlobalRole.SUPER_ADMIN) {
      if (actorRole !== GlobalRole.INSTITUTION_ADMIN) {
        throw new ForbiddenException('Institution administrator access is required.');
      }
      await this.assertInstitutionMembership(institutionId, actorUserId, [InstitutionRole.ADMIN]);

      if (dto.role === InstitutionRole.ADMIN) {
        throw new ForbiddenException('Only a super administrator can appoint an institution administrator.');
      }

      const existingMembership = await this.prisma.institutionMember.findUnique({
        where: { userId: dto.userId },
        select: { institutionId: true },
      });
      if (existingMembership && existingMembership.institutionId !== institutionId) {
        throw new ConflictException('The user already belongs to another institution.');
      }
    }

    try {
      return await this.prisma.institutionMember.upsert({
        where: { userId: dto.userId },
        update: {
          institutionId,
          role: dto.role ?? InstitutionRole.STUDENT,
          branch: dto.branch,
        },
        create: {
          institutionId,
          userId: dto.userId,
          role: dto.role ?? InstitutionRole.STUDENT,
          branch: dto.branch,
        },
      });
    } catch (error) {
      // Let the global exception filter handle unexpected Prisma errors.
      throw error;
    }
  }
}