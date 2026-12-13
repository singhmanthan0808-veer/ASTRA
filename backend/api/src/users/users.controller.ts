import {
  Body,
  Controller,
  Get,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { UpdateMyUserDto } from './dto/update-my-user.dto.js';
import { UsersService } from './users.service.js';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
  };
}

@ApiTags('Users')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @ApiOkResponse({ description: 'Returns the authenticated user profile.' })
  getMyProfile(@Req() request: AuthenticatedRequest) {
    return this.users.getMyProfile(request.user.id);
  }

  @Patch('me')
  @ApiOkResponse({ description: 'Updates the authenticated user profile.' })
  updateMyProfile(
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateMyUserDto,
  ) {
    return this.users.updateMyProfile(request.user.id, dto);
  }
}