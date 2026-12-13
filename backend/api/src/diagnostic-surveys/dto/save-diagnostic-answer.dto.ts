import {
  Allow,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class SaveDiagnosticAnswerDto {
  @IsUUID()
  questionId!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsUUID()
  optionId?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(10000)
  answerText?: string;

  // Allows JSON values such as objects, arrays, strings and numbers.
  // The service explicitly rejects null.
  @Allow()
  answerJson?: unknown;
}
