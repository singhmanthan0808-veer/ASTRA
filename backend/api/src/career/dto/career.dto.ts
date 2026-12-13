import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpsertProfessionalProfileDto {
  @ApiPropertyOptional({ example: 'https://www.linkedin.com/in/example' })
  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(2048)
  linkedinUrl?: string;

  @ApiPropertyOptional({ example: 'octocat' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  githubUsername?: string;
}

export class CreateResumeDto {
  @ApiProperty({ example: 'AI & Full-Stack Engineer Resume' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    example: {
      summary: 'Building scalable AI products',
      skills: ['TypeScript', 'Python', 'NestJS'],
    },
  })
  @IsObject()
  structuredData!: Record<string, any>;
}

export class UpdateResumeDto {
  @ApiPropertyOptional({ example: 'Updated AI Engineer Resume' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    example: { summary: 'Updated professional summary' },
  })
  @IsOptional()
  @IsObject()
  structuredData?: Record<string, any>;
}