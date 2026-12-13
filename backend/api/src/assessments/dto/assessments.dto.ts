import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AssessmentType, SkillLevel } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ListAssessmentsQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit?: number = 20;

  @ApiPropertyOptional({ enum: AssessmentType })
  @IsEnum(AssessmentType)
  @IsOptional()
  type?: AssessmentType;

  @ApiPropertyOptional({ enum: SkillLevel })
  @IsEnum(SkillLevel)
  @IsOptional()
  difficulty?: SkillLevel;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  courseId?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsString()
  @MaxLength(120)
  @IsOptional()
  search?: string;
}

export class CreateAssessmentDto {
  @ApiPropertyOptional({ description: 'Optional course association.' })
  @IsUUID()
  @IsOptional()
  courseId?: string;

  @ApiProperty({ example: 'Foundations of Generative AI' })
  @IsString()
  @MaxLength(200)
  title!: string;

  @ApiProperty({ enum: AssessmentType })
  @IsEnum(AssessmentType)
  type!: AssessmentType;

  @ApiPropertyOptional({ enum: SkillLevel, default: SkillLevel.BEGINNER })
  @IsEnum(SkillLevel)
  @IsOptional()
  difficulty?: SkillLevel = SkillLevel.BEGINNER;

  @ApiPropertyOptional({ minimum: 1, maximum: 600, nullable: true })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(600)
  @IsOptional()
  timeLimitMinutes?: number;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  showSolutionsAfterSubmit?: boolean = false;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  isPublished?: boolean = false;
}

export class UpdateAssessmentDto {
  @ApiPropertyOptional()
  @IsString()
  @MaxLength(200)
  @IsOptional()
  title?: string;

  @ApiPropertyOptional({ enum: SkillLevel })
  @IsEnum(SkillLevel)
  @IsOptional()
  difficulty?: SkillLevel;

  @ApiPropertyOptional({ minimum: 1, maximum: 600, nullable: true })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(600)
  @IsOptional()
  timeLimitMinutes?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  showSolutionsAfterSubmit?: boolean;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isPublished?: boolean;
}

export class CreateQuestionOptionDto {
  @ApiProperty({ example: 'A' })
  @IsString()
  @MaxLength(30)
  value!: string;

  @ApiProperty({ example: 'A vector database stores embeddings for similarity search.' })
  @IsString()
  @MaxLength(1000)
  label!: string;

  @ApiProperty({ default: false })
  @IsBoolean()
  isCorrect!: boolean;

  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  position!: number;
}

export class CreateAssessmentQuestionDto {
  @ApiProperty({ example: 'VECTOR_DATABASES' })
  @IsString()
  @MaxLength(120)
  topicTag!: string;

  @ApiProperty({ enum: SkillLevel, default: SkillLevel.BEGINNER })
  @IsEnum(SkillLevel)
  @IsOptional()
  difficulty?: SkillLevel = SkillLevel.BEGINNER;

  @ApiProperty({ example: 'What is the primary purpose of a vector database?' })
  @IsString()
  @MaxLength(10000)
  prompt!: string;

  @ApiPropertyOptional({ description: 'Reference answer for a free-response question.' })
  @IsString()
  @MaxLength(10000)
  @IsOptional()
  expectedAnswer?: string;

  @ApiPropertyOptional({ type: Object, description: 'Optional grading rubric JSON for later manual/AI review.' })
  @IsOptional()
  rubric?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsString()
  @MaxLength(10000)
  @IsOptional()
  explanation?: string;

  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  position!: number;

  @ApiPropertyOptional({ type: [CreateQuestionOptionDto], description: 'Provide options for an automatically graded single-choice question. Exactly one option must be correct.' })
  @IsArray()
  @ArrayMinSize(2)
  @ValidateNested({ each: true })
  @Type(() => CreateQuestionOptionDto)
  @IsOptional()
  options?: CreateQuestionOptionDto[];
}

export class SaveAssessmentAnswerDto {
  @ApiProperty()
  @IsUUID()
  questionId!: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  selectedOptionId?: string;

  @ApiPropertyOptional()
  @IsString()
  @MaxLength(20000)
  @IsOptional()
  answerText?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  answerJson?: Record<string, unknown> | unknown[];
}