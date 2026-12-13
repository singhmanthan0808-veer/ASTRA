import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, Min, MaxLength } from 'class-validator';

export class CreateLearningGoalDto {
  @ApiProperty({ example: 'Complete 45 mins of Generative AI study' })
  @IsString()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ default: 30, minimum: 5, maximum: 600 })
  @IsInt()
  @Min(5)
  @Max(600)
  @IsOptional()
  targetMinutes?: number = 30;

  @ApiPropertyOptional({ enum: ['DAILY', 'WEEKLY'], default: 'DAILY' })
  @IsIn(['DAILY', 'WEEKLY'])
  @IsOptional()
  frequency?: 'DAILY' | 'WEEKLY' = 'DAILY';
}

export class UpdateLearningGoalDto {
  @ApiPropertyOptional()
  @IsString()
  @MaxLength(200)
  @IsOptional()
  title?: string;

  @ApiPropertyOptional({ minimum: 5, maximum: 600 })
  @IsInt()
  @Min(5)
  @Max(600)
  @IsOptional()
  targetMinutes?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isCompleted?: boolean;
}