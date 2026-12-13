import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SkillLevel } from '@prisma/client';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ProjectFilterDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ example: 'RAG assistant', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: SkillLevel })
  @IsOptional()
  @IsEnum(SkillLevel)
  difficulty?: SkillLevel;
}

export class CreateProjectDto {
  @ApiProperty({ example: 'RAG Document Q&A Assistant', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  title!: string;

  @ApiProperty({ example: 'rag-document-qa-assistant', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug!: string;

  @ApiProperty({ example: 'Build a document question-answering assistant.' })
  @IsString()
  @MaxLength(10000)
  description!: string;

  @ApiProperty({ enum: SkillLevel, default: SkillLevel.BEGINNER })
  @IsEnum(SkillLevel)
  difficulty!: SkillLevel;

  @ApiProperty({
    type: 'array',
    items: { type: 'object' },
    example: [{ step: 1, title: 'Chunking and embeddings' }],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsObject({ each: true })
  roadmapSteps!: Record<string, unknown>[];

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isPremium?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class SubmitProjectDto {
  @ApiPropertyOptional({ example: 'https://github.com/example/project' })
  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(2048)
  githubRepoUrl?: string;

  @ApiPropertyOptional({ example: 'https://example.vercel.app' })
  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(2048)
  liveDemoUrl?: string;

  @ApiPropertyOptional({ maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}

export class UpsertPortfolioDto {
  @ApiProperty({ example: 'manthan-singh-ai', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug!: string;

  @ApiPropertyOptional({ example: 'Full-Stack AI Engineer and Builder', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  headline?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description: 'Ordered list of published Project UUIDs to feature.',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  projectIds?: string[];
}