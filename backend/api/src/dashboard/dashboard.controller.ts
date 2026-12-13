import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateLearningGoalDto, UpdateLearningGoalDto } from './dto/learning-goal.dto.js';

@ApiTags('Dashboard & Learning Goals')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'dashboard', version: '1' })
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Get consolidated M03 Unified Student Dashboard overview' })
  getUnifiedSummary(@Req() req: any) {
    return this.dashboardService.getUnifiedSummary(req.user.id);
  }

  @Get('goals')
  @ApiOperation({ summary: 'List student daily and weekly learning goals' })
  listGoals(@Req() req: any) {
    return this.dashboardService.listGoals(req.user.id);
  }

  @Post('goals')
  @ApiOperation({ summary: 'Create a daily or weekly learning goal' })
  createGoal(@Req() req: any, @Body() dto: CreateLearningGoalDto) {
    return this.dashboardService.createGoal(req.user.id, dto);
  }

  @Patch('goals/:goalId')
  @ApiOperation({ summary: 'Update a learning goal or mark completed' })
  updateGoal(
    @Req() req: any,
    @Param('goalId', ParseUUIDPipe) goalId: string,
    @Body() dto: UpdateLearningGoalDto,
  ) {
    return this.dashboardService.updateGoal(req.user.id, goalId, dto);
  }

  @Delete('goals/:goalId')
  @ApiOperation({ summary: 'Delete a learning goal' })
  deleteGoal(@Req() req: any, @Param('goalId', ParseUUIDPipe) goalId: string) {
    return this.dashboardService.deleteGoal(req.user.id, goalId);
  }
}