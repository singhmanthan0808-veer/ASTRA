import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GlobalRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import {
  AddInstitutionMemberDto,
  CreateInstitutionDto,
  CreateSupportTicketDto,
  RegisterDeviceTokenDto,
  RegisterMediaFileDto,
  ReplySupportTicketDto,
  UpdateTicketStatusDto,
} from './dto/platform-ops.dto.js';
import { PlatformOpsService } from './platform-ops.service.js';

interface AuthenticatedRequest {
  user: { id: string; role: GlobalRole };
}

@ApiTags('Files, Notifications, Support & Institutions (M12)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: '', version: '1' })
export class PlatformOpsController {
  constructor(private readonly opsService: PlatformOpsService) {}

  // Files: these endpoints register/list metadata; binary storage upload is separate.
  @Get('files')
  @ApiOperation({ summary: 'List uploaded media file metadata for the current user' })
  listMyFiles(@Req() req: AuthenticatedRequest) {
    return this.opsService.listMyFiles(req.user.id);
  }

  @Post('files')
  @ApiOperation({ summary: 'Register metadata for a user-scoped media object' })
  registerFile(@Req() req: AuthenticatedRequest, @Body() dto: RegisterMediaFileDto) {
    return this.opsService.registerFile(req.user.id, dto);
  }

  // Notifications and push-device registration.
  @Get('notifications')
  @ApiOperation({ summary: 'List the current user notifications and unread count' })
  listNotifications(@Req() req: AuthenticatedRequest) {
    return this.opsService.listNotifications(req.user.id);
  }

  @Patch('notifications/:notificationId/read')
  @ApiOperation({ summary: 'Mark an owned notification as read' })
  markNotificationRead(
    @Req() req: AuthenticatedRequest,
    @Param('notificationId', ParseUUIDPipe) notificationId: string,
  ) {
    return this.opsService.markNotificationRead(req.user.id, notificationId);
  }

  @Post('notifications/device-tokens')
  @ApiOperation({ summary: 'Register an Expo, Android, iOS, or web push token' })
  registerDeviceToken(
    @Req() req: AuthenticatedRequest,
    @Body() dto: RegisterDeviceTokenDto,
  ) {
    return this.opsService.registerDeviceToken(req.user.id, dto);
  }

  // Support tickets.
  @Get('support/tickets')
  @ApiOperation({ summary: 'List own support tickets; super admins can list all tickets' })
  listTickets(@Req() req: AuthenticatedRequest) {
    return this.opsService.listTickets(req.user.id, req.user.role);
  }

  @Post('support/tickets')
  @ApiOperation({ summary: 'Create a support ticket' })
  createTicket(@Req() req: AuthenticatedRequest, @Body() dto: CreateSupportTicketDto) {
    return this.opsService.createTicket(req.user.id, dto);
  }

  @Post('support/tickets/:ticketId/messages')
  @ApiOperation({ summary: 'Reply to an owned support ticket or reply as super admin' })
  replyTicket(
    @Req() req: AuthenticatedRequest,
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Body() dto: ReplySupportTicketDto,
  ) {
    return this.opsService.replyTicket(req.user.id, req.user.role, ticketId, dto);
  }

  @Patch('support/tickets/:ticketId/status')
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update a support ticket status (Super Admin)' })
  updateTicketStatus(
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Body() dto: UpdateTicketStatusDto,
  ) {
    return this.opsService.updateTicketStatus(ticketId, dto);
  }

  // Institutions.
  @Get('institutions')
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'List partner institutions (Super Admin)' })
  listInstitutions() {
    return this.opsService.listInstitutions();
  }

  @Post('institutions')
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a partner institution (Super Admin)' })
  createInstitution(@Body() dto: CreateInstitutionDto) {
    return this.opsService.createInstitution(dto);
  }

  @Get('institutions/:institutionId/members')
  @Roles(GlobalRole.SUPER_ADMIN, GlobalRole.INSTITUTION_ADMIN, GlobalRole.FACULTY)
  @ApiOperation({ summary: 'List members for an institution the caller can access' })
  listInstitutionMembers(
    @Req() req: AuthenticatedRequest,
    @Param('institutionId', ParseUUIDPipe) institutionId: string,
  ) {
    return this.opsService.listInstitutionMembers(
      institutionId,
      req.user.id,
      req.user.role,
    );
  }

  @Post('institutions/:institutionId/members')
  @Roles(GlobalRole.SUPER_ADMIN, GlobalRole.INSTITUTION_ADMIN)
  @ApiOperation({ summary: 'Add or update a member in an institution' })
  addInstitutionMember(
    @Req() req: AuthenticatedRequest,
    @Param('institutionId', ParseUUIDPipe) institutionId: string,
    @Body() dto: AddInstitutionMemberDto,
  ) {
    return this.opsService.addInstitutionMember(
      institutionId,
      req.user.id,
      req.user.role,
      dto,
    );
  }
}