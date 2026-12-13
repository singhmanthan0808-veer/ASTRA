import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InstitutionRole, TicketStatus, TokenPlatform } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class RegisterMediaFileDto {
  @ApiProperty({ example: 'resume-2026.pdf' })
  @IsString()
  @MaxLength(255)
  fileName!: string;

  @ApiProperty({ example: 'application/pdf' })
  @IsString()
  @MaxLength(100)
  mimeType!: string;

  @ApiProperty({ example: 245760, minimum: 1 })
  @IsInt()
  @Min(1)
  sizeBytes!: number;

  @ApiProperty({ example: 'astra-uploads' })
  @IsString()
  @MaxLength(100)
  bucket!: string;

  @ApiProperty({ example: 'users/<userId>/resume-2026.pdf' })
  @IsString()
  @MaxLength(500)
  objectKey!: string;

  @ApiPropertyOptional({ example: 'https://cdn.example.com/resume-2026.pdf' })
  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(2048)
  publicUrl?: string;
}

export class RegisterDeviceTokenDto {
  @ApiProperty({ example: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]' })
  @IsString()
  @MaxLength(500)
  token!: string;

  @ApiProperty({ enum: TokenPlatform })
  @IsEnum(TokenPlatform)
  platform!: TokenPlatform;
}

export class CreateSupportTicketDto {
  @ApiProperty({ example: 'TECHNICAL' })
  @IsString()
  @MaxLength(80)
  category!: string;

  @ApiProperty({ example: 'Unable to load Lesson 4 video' })
  @IsString()
  @MaxLength(200)
  subject!: string;

  @ApiProperty({ example: 'The lesson video does not start after pressing play.' })
  @IsString()
  @MaxLength(5000)
  message!: string;
}

export class ReplySupportTicketDto {
  @ApiProperty({ example: 'Thank you. We are investigating this issue.' })
  @IsString()
  @MaxLength(5000)
  message!: string;
}

export class UpdateTicketStatusDto {
  @ApiProperty({ enum: TicketStatus })
  @IsEnum(TicketStatus)
  status!: TicketStatus;
}

export class CreateInstitutionDto {
  @ApiProperty({ example: 'Example Institute of Technology' })
  @IsString()
  @MaxLength(200)
  name!: string;

  @ApiProperty({ example: 'EXAMPLE-TECH' })
  @IsString()
  @MaxLength(50)
  code!: string;

  @ApiPropertyOptional({ example: 'example.edu' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  domain?: string;
}

export class AddInstitutionMemberDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  userId!: string;

  @ApiPropertyOptional({ enum: InstitutionRole, default: InstitutionRole.STUDENT })
  @IsOptional()
  @IsEnum(InstitutionRole)
  role?: InstitutionRole = InstitutionRole.STUDENT;

  @ApiPropertyOptional({ example: 'CSE-AI' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  branch?: string;
}