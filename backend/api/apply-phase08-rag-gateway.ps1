$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath 'C:\ASTRA\backend\api'

$apiRoot = (Get-Location).Path
$aiRoot = 'C:\ASTRA\ai\services'
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$utf8NoBom = New-Object System.Text.UTF8Encoding $false

function Get-EnvValue {
    param([string]$Content, [string]$Name)
    $pattern = '(?m)^\s*' + [regex]::Escape($Name) + '\s*=\s*(?:"([^"]*)"|''([^'']*)''|([^#\r\n]*))\s*(?:#.*)?$'
    $match = [regex]::Match($Content, $pattern)
    if (-not $match.Success) { return $null }
    foreach ($index in 1..3) {
        if ($match.Groups[$index].Success) { return $match.Groups[$index].Value.Trim() }
    }
    return ''
}

Write-Host 'ASTRA PHASE 08 - AUTHENTICATED NESTJS RAG GATEWAY' -ForegroundColor Cyan

# Preflight: verify both services and their internal-secret contract.
$required = @(
    '.env',
    'src/ai-sessions/ai-inference.service.ts',
    'src/ai-sessions/ai-sessions.module.ts',
    'src/ai-sessions/ai-sessions.controller.ts',
    'src/auth/jwt-auth.guard.ts',
    'src/auth/guards/roles.guard.ts'
)
foreach ($relative in $required) {
    if (-not (Test-Path -LiteralPath (Join-Path $apiRoot $relative) -PathType Leaf)) {
        throw "Preflight failed: missing API file $relative. No files changed."
    }
}
foreach ($relative in @('.env','app/routers/rag.py','app/schemas/rag.py','app/core/security.py')) {
    if (-not (Test-Path -LiteralPath (Join-Path $aiRoot $relative) -PathType Leaf)) {
        throw "Preflight failed: missing FastAPI file $relative. No files changed."
    }
}

$apiEnvPath = Join-Path $apiRoot '.env'
$apiEnv = [IO.File]::ReadAllText($apiEnvPath)
$fastEnv = [IO.File]::ReadAllText((Join-Path $aiRoot '.env'))
$apiUrl = Get-EnvValue $apiEnv 'AI_SERVICE_URL'
$apiSecret = Get-EnvValue $apiEnv 'AI_INTERNAL_SECRET'
$fastSecret = Get-EnvValue $fastEnv 'INTERNAL_AI_SECRET'

if ($apiUrl -ne 'http://127.0.0.1:8001') {
    throw 'Preflight failed: NestJS AI_SERVICE_URL must be http://127.0.0.1:8001. No files changed.'
}
if ([string]::IsNullOrWhiteSpace($apiSecret) -or $apiSecret -cne $fastSecret) {
    throw 'Preflight failed: NestJS and FastAPI internal secrets are missing or do not match. No files changed.'
}
& git -C C:\ASTRA check-ignore -q -- 'backend/api/.env'
if ($LASTEXITCODE -ne 0) {
    throw 'Preflight failed: backend/api/.env is not Git-ignored. No files changed.'
}

$inferencePath = Join-Path $apiRoot 'src/ai-sessions/ai-inference.service.ts'
$modulePath = Join-Path $apiRoot 'src/ai-sessions/ai-sessions.module.ts'
$ragControllerPath = Join-Path $apiRoot 'src/ai-sessions/rag.controller.ts'
$ragDtoPath = Join-Path $apiRoot 'src/ai-sessions/dto/rag.dto.ts'

if ((Test-Path $ragControllerPath) -or (Test-Path $ragDtoPath)) {
    throw 'Preflight stopped: a RAG gateway controller or DTO already exists. Inspect it before applying this patch. No files changed.'
}

$existingInference = [IO.File]::ReadAllText($inferencePath)
$existingModule = [IO.File]::ReadAllText($modulePath)
if (-not $existingInference.Contains('export class AiInferenceService')) {
    throw 'Preflight failed: expected AiInferenceService class was not found. No files changed.'
}
if (-not $existingModule.Contains("import { AiSessionsController } from './ai-sessions.controller.js';") -or
    -not $existingModule.Contains('controllers: [AiSessionsController],')) {
    throw 'Preflight failed: AiSessionsModule structure differs from the expected baseline. No files changed.'
}

$ragRouter = [IO.File]::ReadAllText((Join-Path $aiRoot 'app/routers/rag.py'))
foreach ($route in @('@router.post("/documents"','@router.delete("/documents/{source_type}/{source_id}")','@router.post("/search"','@router.post("/answer"','@router.post("/feedback"','@router.get("/metrics"')) {
    if (-not $ragRouter.Contains($route)) {
        throw "Preflight failed: FastAPI RAG contract missing $route. No files changed."
    }
}

# Build updated files in memory before writing anything.
$inferenceService = @'
import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface AiInferenceRequest {
  prompt_key: string;
  user_prompt: string;
  context?: Record<string, unknown>;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  json_mode?: boolean;
}

export interface AiInferenceResult {
  content: string;
  mock: boolean;
  usage: {
    modelName: string;
    promptVersion: string;
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd: number | null;
    estimatedCostInr: number | null;
    durationMs: number;
  };
}

const RAG_SOURCE_TYPES = [
  'COURSE', 'LESSON', 'PROJECT', 'DOCUMENT', 'NOTE', 'ASSESSMENT',
] as const;

type RagSourceType = (typeof RAG_SOURCE_TYPES)[number];

@Injectable()
export class AiInferenceService {
  constructor(private readonly config: ConfigService) {}

  private async request<T>(
    path: string,
    userId: string,
    method: 'GET' | 'POST' | 'DELETE' = 'POST',
    payload?: unknown,
  ): Promise<T> {
    const baseUrl = this.config.get<string>('AI_SERVICE_URL');
    const internalSecret = this.config.get<string>('AI_INTERNAL_SECRET');

    if (!baseUrl || !internalSecret) {
      throw new ServiceUnavailableException(
        'AI service URL or internal credentials are not configured.',
      );
    }
    if (!userId) {
      throw new BadRequestException('Authenticated user identity is missing.');
    }

    const headers: Record<string, string> = {
      'X-Internal-Secret': internalSecret,
      'X-User-Id': userId,
    };
    const options: RequestInit = {
      method,
      headers,
      signal: AbortSignal.timeout(90000),
    };
    if (payload !== undefined) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(payload);
    }

    let response: Response;
    try {
      response = await fetch(new URL(path, baseUrl), options);
    } catch {
      throw new ServiceUnavailableException(
        'ASTRA AI service is unreachable or timed out.',
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        `ASTRA AI service returned HTTP ${response.status}.`,
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new BadGatewayException('ASTRA AI service returned invalid JSON.');
    }
  }

  async complete(
    userId: string,
    payload: AiInferenceRequest,
  ): Promise<AiInferenceResult> {
    return this.request<AiInferenceResult>(
      '/internal/ai/complete', userId, 'POST', payload,
    );
  }

  async upsertRagDocument<T>(userId: string, payload: T) {
    return this.request(
      '/internal/rag/documents', userId, 'POST', payload,
    );
  }

  async deleteRagDocument(userId: string, sourceType: string, sourceId: string) {
    if (!RAG_SOURCE_TYPES.includes(sourceType as RagSourceType)) {
      throw new BadRequestException('Unsupported RAG source type.');
    }
    return this.request(
      `/internal/rag/documents/${encodeURIComponent(sourceType)}/${encodeURIComponent(sourceId)}`,
      userId,
      'DELETE',
    );
  }

  async searchRag<T>(userId: string, payload: T) {
    return this.request('/internal/rag/search', userId, 'POST', payload);
  }

  async answerRag<T>(userId: string, payload: T) {
    return this.request('/internal/rag/answer', userId, 'POST', payload);
  }

  async submitRagFeedback<T>(userId: string, payload: T) {
    return this.request('/internal/rag/feedback', userId, 'POST', payload);
  }

  async getRagMetrics(userId: string) {
    return this.request('/internal/rag/metrics', userId, 'GET');
  }
}
'@

$ragDto = @'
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
'@

$ragController = @'
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GlobalRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AiInferenceService } from './ai-inference.service.js';
import {
  RagDocumentUpsertDto,
  RagFeedbackDto,
  RagSearchDto,
} from './dto/rag.dto.js';

@ApiTags('AI Retrieval-Augmented Generation (RAG)')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'ai/rag', version: '1' })
export class RagController {
  constructor(private readonly inference: AiInferenceService) {}

  @Post('documents')
  @ApiOperation({ summary: 'Index a document for the authenticated user' })
  upsertDocument(@Req() req: any, @Body() dto: RagDocumentUpsertDto) {
    return this.inference.upsertRagDocument(req.user.id, dto);
  }

  @Delete('documents/:sourceType/:sourceId')
  @ApiOperation({ summary: 'Delete an indexed document belonging to the authenticated user' })
  deleteDocument(
    @Req() req: any,
    @Param('sourceType') sourceType: string,
    @Param('sourceId') sourceId: string,
  ) {
    return this.inference.deleteRagDocument(req.user.id, sourceType, sourceId);
  }

  @Post('search')
  @ApiOperation({ summary: 'Search the authenticated user knowledge base' })
  search(@Req() req: any, @Body() dto: RagSearchDto) {
    return this.inference.searchRag(req.user.id, dto);
  }

  @Post('answer')
  @ApiOperation({ summary: 'Generate a grounded answer from the authenticated user knowledge base' })
  answer(@Req() req: any, @Body() dto: RagSearchDto) {
    return this.inference.answerRag(req.user.id, dto);
  }

  @Post('feedback')
  @ApiOperation({ summary: 'Submit feedback for an authenticated user RAG response' })
  feedback(@Req() req: any, @Body() dto: RagFeedbackDto) {
    return this.inference.submitRagFeedback(req.user.id, dto);
  }

  @Get('metrics')
  @Roles(GlobalRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get aggregate RAG quality metrics (Super Admin)' })
  metrics(@Req() req: any) {
    return this.inference.getRagMetrics(req.user.id);
  }
}
'@

$moduleImport = "import { RagController } from './rag.controller.js';"
$moduleUpdated = $existingModule.Replace(
    "import { AiSessionsController } from './ai-sessions.controller.js';",
    "import { AiSessionsController } from './ai-sessions.controller.js';`r`n$moduleImport"
).Replace(
    'controllers: [AiSessionsController],',
    'controllers: [AiSessionsController, RagController],'
)
if (-not $moduleUpdated.Contains('RagController')) {
    throw 'Module update validation failed. No files changed.'
}

# Back up existing implementation before any write.
$backupDir = Join-Path $apiRoot "backups\phase08-rag-gateway-$timestamp"
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
Copy-Item $inferencePath (Join-Path $backupDir 'ai-inference.service.ts')
Copy-Item $modulePath (Join-Path $backupDir 'ai-sessions.module.ts')

try {
    [IO.File]::WriteAllText($inferencePath, $inferenceService, $utf8NoBom)
    [IO.File]::WriteAllText($modulePath, $moduleUpdated, $utf8NoBom)

    New-Item -ItemType Directory -Force (Split-Path $ragDtoPath -Parent) | Out-Null
    [IO.File]::WriteAllText($ragDtoPath, $ragDto, $utf8NoBom)
    [IO.File]::WriteAllText($ragControllerPath, $ragController, $utf8NoBom)

    Write-Host 'RAG gateway files written. Running NestJS build...' -ForegroundColor Cyan
    npm run build
    if ($LASTEXITCODE -ne 0) {
        throw 'NestJS build failed.'
    }

    Write-Host ''
    Write-Host 'PHASE 08 NESTJS RAG GATEWAY BUILD PASSED.' -ForegroundColor Green
    Write-Host "Backup: $backupDir"
    Write-Host 'Routes added: documents, delete document, search, answer, feedback, metrics.'
    Write-Host 'All RAG user routes derive user ID from the verified JWT; user IDs are not accepted in request bodies.'
    Write-Host 'RAG metrics are restricted to SUPER_ADMIN.' -ForegroundColor Green
}
catch {
    Write-Host 'Build failed. Restoring previous files...' -ForegroundColor Red
    Copy-Item (Join-Path $backupDir 'ai-inference.service.ts') $inferencePath -Force
    Copy-Item (Join-Path $backupDir 'ai-sessions.module.ts') $modulePath -Force
    foreach ($newFile in @($ragDtoPath, $ragControllerPath)) {
        if (Test-Path $newFile) { Remove-Item $newFile -Force }
    }
    throw
}
