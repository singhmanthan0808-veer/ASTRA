import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export const AI_PROMPT_KEYS = [
  'STUDY_BUDDY',
  'DOUBT_SOLVER',
  'QUIZ_GENERATOR',
  'STUDY_PLANNER',
  'CODE_EVALUATOR',
  'CAREER_ANALYZER',
] as const;

export type AiPromptKey = (typeof AI_PROMPT_KEYS)[number];

export class CreateAiConversationDto {
  @ApiPropertyOptional({ example: 'Transformer Attention Doubt Session', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  courseId?: string;
}

export class AppendAiMessageDto {
  @ApiProperty({
    example: 'Explain self-attention in simple terms with a Python example.',
    minLength: 1,
    maxLength: 15000,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(15000)
  content!: string;

  @ApiPropertyOptional({ enum: [...AI_PROMPT_KEYS], default: 'STUDY_BUDDY' })
  @IsOptional()
  @IsIn([...AI_PROMPT_KEYS])
  promptKey?: AiPromptKey;
}