import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const RAG_SOURCE_TYPES = [
  'COURSE', 'LESSON', 'PROJECT', 'DOCUMENT', 'NOTE', 'ASSESSMENT',
] as const;

export const RAG_FEEDBACK_CATEGORIES = [
  'ACCURATE', 'INACCURATE', 'INCOMPLETE', 'IRRELEVANT', 'OTHER',
] as const;

export class RagDocumentUpsertDto {
  @ApiProperty({ enum: [...RAG_SOURCE_TYPES] })
  @IsIn([...RAG_SOURCE_TYPES])
  source_type!: (typeof RAG_SOURCE_TYPES)[number];

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  source_id!: string;

  @ApiProperty({ maxLength: 300 })
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  title!: string;

  @ApiProperty({ maxLength: 50000 })
  @IsString()
  @MinLength(1)
  @MaxLength(50000)
  content!: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class RagSearchDto {
  @ApiProperty({ minLength: 2, maxLength: 2000 })
  @IsString()
  @MinLength(2)
  @MaxLength(2000)
  query!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 10, default: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  limit?: number;

  @ApiPropertyOptional({ enum: [...RAG_SOURCE_TYPES] })
  @IsOptional()
  @IsIn([...RAG_SOURCE_TYPES])
  source_type?: (typeof RAG_SOURCE_TYPES)[number];

  @ApiPropertyOptional({ minimum: -1, maximum: 1, default: 0.3 })
  @IsOptional()
  @IsNumber()
  @Min(-1)
  @Max(1)
  min_similarity?: number;
}

export class RagFeedbackDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  query_log_id!: string;

  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiPropertyOptional({ enum: [...RAG_FEEDBACK_CATEGORIES], default: 'OTHER' })
  @IsOptional()
  @IsIn([...RAG_FEEDBACK_CATEGORIES])
  category?: (typeof RAG_FEEDBACK_CATEGORIES)[number];

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}