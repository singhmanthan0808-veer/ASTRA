$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath 'C:\ASTRA\backend\api'

$apiRoot = (Get-Location).Path
$aiRoot = 'C:\ASTRA\ai\services'
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$utf8NoBom = New-Object System.Text.UTF8Encoding $false
$written = @()
$backups = @{}
$buildPassed = $false

Write-Host 'ASTRA PHASE 08 - NESTJS / FASTAPI INTEGRATION (V2)' -ForegroundColor Cyan
Write-Host "API root: $apiRoot"
Write-Host "AI root:  $aiRoot"

function Read-EnvValue {
    param(
        [string]$Content,
        [string]$Name
    )

    $namePattern = [regex]::Escape($Name)
    $pattern = '(?m)^\s*' + $namePattern + '\s*=\s*(?:"([^"]*)"|''([^'']*)''|([^#\r\n]*))\s*(?:#.*)?$'
    $match = [regex]::Match($Content, $pattern)
    if (-not $match.Success) { return $null }

    foreach ($groupNumber in 1..3) {
        if ($match.Groups[$groupNumber].Success) {
            return $match.Groups[$groupNumber].Value.Trim()
        }
    }
    return ''
}

function Set-EnvValue {
    param(
        [string]$Content,
        [string]$Name,
        [string]$Value
    )

    $line = $Name + '="' + $Value + '"'
    $namePattern = [regex]::Escape($Name)
    $pattern = '(?m)^\s*' + $namePattern + '\s*=.*$'
    $match = [regex]::Match($Content, $pattern)

    if ($match.Success) {
        return $Content.Substring(0, $match.Index) + $line + $Content.Substring($match.Index + $match.Length)
    }

    if ($Content.Length -gt 0 -and -not $Content.EndsWith("`n")) {
        $Content += "`r`n"
    }
    return $Content + $line + "`r`n"
}

function Write-TargetFile {
    param(
        [string]$RelativePath,
        [string]$Content
    )

    $fullPath = Join-Path $apiRoot $RelativePath
    $directory = Split-Path -Parent $fullPath
    if (-not (Test-Path -LiteralPath $directory -PathType Container)) {
        New-Item -ItemType Directory -Path $directory -Force | Out-Null
    }
    [System.IO.File]::WriteAllText($fullPath, $Content, $utf8NoBom)
    $script:written += $RelativePath
}

# -----------------------------------------------------------------------------
# 0. Preflight. No files are changed before every check succeeds.
# -----------------------------------------------------------------------------
$requiredApiFiles = @(
    '.env',
    'package.json',
    'prisma/schema.prisma',
    'src/ai-sessions/dto/ai-sessions.dto.ts',
    'src/ai-sessions/ai-sessions.service.ts',
    'src/ai-sessions/ai-sessions.controller.ts',
    'src/ai-sessions/ai-sessions.module.ts',
    'src/prisma/prisma.service.ts'
)
foreach ($file in $requiredApiFiles) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
        throw "Preflight failed: required API file is missing: $file. Nothing was changed."
    }
}

$requiredAiFiles = @(
    (Join-Path $aiRoot '.env'),
    (Join-Path $aiRoot 'app/routers/internal.py'),
    (Join-Path $aiRoot 'app/schemas/ai.py'),
    (Join-Path $aiRoot 'app/core/security.py')
)
foreach ($file in $requiredAiFiles) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
        throw "Preflight failed: required FastAPI file is missing: $file. Nothing was changed."
    }
}

$servicePath = 'src/ai-sessions/ai-sessions.service.ts'
$dtoPath = 'src/ai-sessions/dto/ai-sessions.dto.ts'
$controllerPath = 'src/ai-sessions/ai-sessions.controller.ts'
$modulePath = 'src/ai-sessions/ai-sessions.module.ts'
$schemaPath = 'prisma/schema.prisma'

$existingService = [System.IO.File]::ReadAllText((Resolve-Path $servicePath))
$existingDto = [System.IO.File]::ReadAllText((Resolve-Path $dtoPath))
$existingController = [System.IO.File]::ReadAllText((Resolve-Path $controllerPath))
$existingModule = [System.IO.File]::ReadAllText((Resolve-Path $modulePath))
$schema = [System.IO.File]::ReadAllText((Resolve-Path $schemaPath))
$fastApiRouter = [System.IO.File]::ReadAllText((Join-Path $aiRoot 'app/routers/internal.py'))
$fastApiSecurity = [System.IO.File]::ReadAllText((Join-Path $aiRoot 'app/core/security.py'))

foreach ($token in @(
    'async appendUserMessage(',
    'async getMyUsageSummary('
)) {
    if (-not $existingService.Contains($token)) {
        throw "Preflight failed: existing AI Sessions service does not match expected baseline ($token). Nothing was changed."
    }
}
# The installed service persists messages inside a Prisma transaction (tx.aiMessage.create).
# Also accept the equivalent direct Prisma call used by earlier implementations.
if (-not ($existingService.Contains('tx.aiMessage.create(') -or $existingService.Contains('this.prisma.aiMessage.create('))) {
    throw 'Preflight failed: no recognized Prisma AI message persistence call was found. Nothing was changed.'
}
foreach ($token in @('export class AppendAiMessageDto', 'export class CreateAiConversationDto')) {
    if (-not $existingDto.Contains($token)) {
        throw "Preflight failed: AI Sessions DTO does not match expected baseline ($token). Nothing was changed."
    }
}
foreach ($token in @('JwtAuthGuard', 'RolesGuard', "@Controller({ path: 'ai', version: '1' })")) {
    if (-not $existingController.Contains($token)) {
        throw "Preflight failed: AI Sessions controller is missing expected security/routing marker ($token). Nothing was changed."
    }
}
foreach ($token in @('AiSessionsController', 'AiSessionsService', 'PrismaModule', 'AuthModule')) {
    if (-not $existingModule.Contains($token)) {
        throw "Preflight failed: AI Sessions module is missing $token. Nothing was changed."
    }
}
foreach ($token in @('enum AiMessageRole', 'enum AnalysisStatus', 'model AiConversation', 'model AiMessage', 'model AiUsageLog', 'model StudentProfile')) {
    if (-not $schema.Contains($token)) {
        throw "Preflight failed: Prisma schema is missing $token. No migrations are part of this integration."
    }
}
if (-not $fastApiRouter.Contains('router = APIRouter(prefix="/internal/ai"')) {
    throw 'Preflight failed: FastAPI internal AI router prefix was not found. Nothing was changed.'
}
if (-not $fastApiRouter.Contains('@router.post("/complete")')) {
    throw 'Preflight failed: FastAPI completion endpoint was not found. Nothing was changed.'
}
if (-not $fastApiSecurity.Contains('alias="X-Internal-Secret"')) {
    throw 'Preflight failed: FastAPI internal secret header contract was not found. Nothing was changed.'
}

$inferenceServicePath = Join-Path $apiRoot 'src/ai-sessions/ai-inference.service.ts'
if (Test-Path -LiteralPath $inferenceServicePath -PathType Leaf) {
    throw 'Preflight stopped: src/ai-sessions/ai-inference.service.ts already exists. Inspect it before replacing anything. Nothing was changed.'
}

# Read the generated FastAPI internal secret locally; never print or transmit it here.
$fastApiEnv = [System.IO.File]::ReadAllText((Join-Path $aiRoot '.env'))
$internalSecret = Read-EnvValue -Content $fastApiEnv -Name 'INTERNAL_AI_SECRET'
if ([string]::IsNullOrWhiteSpace($internalSecret) -or $internalSecret.Length -lt 32) {
    throw 'Preflight failed: FastAPI .env must contain an INTERNAL_AI_SECRET of at least 32 characters. Nothing was changed.'
}

$apiEnvPath = Join-Path $apiRoot '.env'
$apiEnv = [System.IO.File]::ReadAllText($apiEnvPath)
$apiExistingSecret = Read-EnvValue -Content $apiEnv -Name 'AI_INTERNAL_SECRET'
$apiEnvUpdated = Set-EnvValue -Content $apiEnv -Name 'AI_SERVICE_URL' -Value 'http://127.0.0.1:8000'
$apiEnvUpdated = Set-EnvValue -Content $apiEnvUpdated -Name 'AI_INTERNAL_SECRET' -Value $internalSecret

$examplePath = Join-Path $apiRoot '.env.example'
$exampleExists = Test-Path -LiteralPath $examplePath -PathType Leaf
if ($exampleExists) {
    $exampleEnv = [System.IO.File]::ReadAllText($examplePath)
} else {
    $exampleEnv = ''
}
$exampleEnvUpdated = Set-EnvValue -Content $exampleEnv -Name 'AI_SERVICE_URL' -Value 'http://127.0.0.1:8000'
$exampleEnvUpdated = Set-EnvValue -Content $exampleEnvUpdated -Name 'AI_INTERNAL_SECRET' -Value 'replace-with-the-same-random-secret-configured-in-ai-services'

Write-Host 'Preflight passed: API, FastAPI route, schema contracts, and matching local secret were found.' -ForegroundColor Green
if (-not [string]::IsNullOrWhiteSpace($apiExistingSecret) -and $apiExistingSecret -ne $internalSecret) {
    Write-Host 'API AI_INTERNAL_SECRET differs from FastAPI INTERNAL_AI_SECRET; the installer will synchronize it and create a local .env backup.' -ForegroundColor Yellow
}

# -----------------------------------------------------------------------------
# 1. Define the inference client and the patched service/DTO.
# -----------------------------------------------------------------------------
$inferenceService = @'
import {
  BadGatewayException,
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

@Injectable()
export class AiInferenceService {
  constructor(private readonly config: ConfigService) {}

  async complete(
    userId: string,
    payload: AiInferenceRequest,
  ): Promise<AiInferenceResult> {
    const baseUrl = this.config.get<string>('AI_SERVICE_URL') ?? 'http://127.0.0.1:8000';
    const internalSecret = this.config.get<string>('AI_INTERNAL_SECRET');

    if (!internalSecret) {
      throw new ServiceUnavailableException(
        'AI service credentials are not configured on the API server.',
      );
    }

    let response: Response;
    try {
      response = await fetch(new URL('/internal/ai/complete', baseUrl), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Secret': internalSecret,
          'X-User-Id': userId,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(65000),
      });
    } catch {
      throw new ServiceUnavailableException(
        'ASTRA AI service is unreachable or timed out. The user message has been saved; retry shortly.',
      );
    }

    if (!response.ok) {
      // Do not forward downstream response bodies or credentials to the client.
      throw new BadGatewayException(
        `ASTRA AI service returned HTTP ${response.status}. The user message has been saved; retry shortly.`,
      );
    }

    let result: AiInferenceResult;
    try {
      result = (await response.json()) as AiInferenceResult;
    } catch {
      throw new BadGatewayException(
        'ASTRA AI service returned an invalid response. The user message has been saved; retry shortly.',
      );
    }

    if (
      !result ||
      typeof result.content !== 'string' ||
      !result.content.trim() ||
      !result.usage ||
      typeof result.usage.modelName !== 'string'
    ) {
      throw new BadGatewayException(
        'ASTRA AI service returned an incomplete response. The user message has been saved; retry shortly.',
      );
    }

    return result;
  }
}
'@

$aiDto = @'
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
'@

$aiService = @'
import { Injectable, NotFoundException } from '@nestjs/common';
import {
  AnalysisStatus,
  AiMessageRole,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  AppendAiMessageDto,
  CreateAiConversationDto,
} from './dto/ai-sessions.dto.js';
import { AiInferenceService, type AiInferenceResult } from './ai-inference.service.js';

@Injectable()
export class AiSessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inference: AiInferenceService,
  ) {}

  async listConversations(userId: string) {
    return this.prisma.aiConversation.findMany({
      where: { userId },
      include: {
        course: { select: { id: true, title: true, slug: true } },
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async createConversation(userId: string, dto: CreateAiConversationDto) {
    if (dto.courseId) {
      const course = await this.prisma.course.findUnique({
        where: { id: dto.courseId },
        select: { id: true },
      });
      if (!course) {
        throw new NotFoundException('Course not found.');
      }
    }

    return this.prisma.aiConversation.create({
      data: {
        userId,
        title: dto.title?.trim() || 'New Study Session',
        courseId: dto.courseId ?? null,
      },
    });
  }

  async getConversationById(userId: string, conversationId: string) {
    const conversation = await this.prisma.aiConversation.findFirst({
      where: { id: conversationId, userId },
      include: {
        course: { select: { id: true, title: true, slug: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!conversation) {
      throw new NotFoundException('AI conversation not found.');
    }

    return conversation;
  }

  async appendUserMessage(
    userId: string,
    conversationId: string,
    dto: AppendAiMessageDto,
  ) {
    const conversation = await this.prisma.aiConversation.findFirst({
      where: { id: conversationId, userId },
      include: {
        course: {
          select: { id: true, title: true, slug: true, description: true, level: true },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundException('AI conversation not found.');
    }

    // Persist the user's message before calling the provider. A downstream outage
    // therefore never silently discards the student's submitted question.
    const userMessage = await this.prisma.aiMessage.create({
      data: {
        conversationId,
        role: AiMessageRole.USER,
        content: dto.content.trim(),
      },
    });

    await this.prisma.aiConversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    const [previousMessages, studentProfile] = await Promise.all([
      this.prisma.aiMessage.findMany({
        where: {
          conversationId,
          id: { not: userMessage.id },
          role: { in: [AiMessageRole.USER, AiMessageRole.ASSISTANT] },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { role: true, content: true },
      }),
      this.prisma.studentProfile.findUnique({
        where: { userId },
        select: {
          educationStage: true,
          academicBranch: true,
          academicYear: true,
          interests: true,
          primaryObjectives: true,
          skillLevel: true,
          preferredPace: true,
        },
      }),
    ]);

    const promptKey = dto.promptKey ?? 'STUDY_BUDDY';
    const history = previousMessages
      .reverse()
      .map((message) => ({
        role: message.role === AiMessageRole.USER ? 'user' as const : 'assistant' as const,
        content: message.content,
      }));

    // The input message is intentionally retained if the downstream call fails.
    const inferenceResult: AiInferenceResult = await this.inference.complete(userId, {
      prompt_key: promptKey,
      user_prompt: dto.content.trim(),
      context: {
        studentProfile,
        course: conversation.course,
      },
      history,
    });

    const usage = inferenceResult.usage;
    const assistantMessage = await this.prisma.$transaction(async (tx) => {
      const assistant = await tx.aiMessage.create({
        data: {
          conversationId,
          role: AiMessageRole.ASSISTANT,
          content: inferenceResult.content,
          modelName: usage.modelName,
          promptVersion: usage.promptVersion,
          inputTokens: usage.inputTokens ?? 0,
          outputTokens: usage.outputTokens ?? 0,
        },
      });

      await tx.aiUsageLog.create({
        data: {
          userId,
          featureCode: inferenceResult.mock ? `${promptKey}_MOCK` : promptKey,
          modelName: usage.modelName,
          promptVersion: usage.promptVersion,
          inputTokens: usage.inputTokens ?? 0,
          outputTokens: usage.outputTokens ?? 0,
          // AiUsageLog.estimatedCost is stored in USD for provider cost reporting.
          estimatedCost:
            usage.estimatedCostUsd === null || usage.estimatedCostUsd === undefined
              ? undefined
              : new Prisma.Decimal(String(usage.estimatedCostUsd)),
          durationMs: usage.durationMs ?? null,
          status: AnalysisStatus.COMPLETED,
        },
      });

      await tx.aiConversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });

      return assistant;
    });

    return {
      userMessage,
      assistantMessage,
      usage: {
        ...usage,
        mock: inferenceResult.mock,
        costCurrency: 'USD',
      },
    };
  }

  async getMyUsageSummary(userId: string) {
    const [logs, totals] = await Promise.all([
      this.prisma.aiUsageLog.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      this.prisma.aiUsageLog.aggregate({
        where: { userId },
        _sum: {
          inputTokens: true,
          outputTokens: true,
          durationMs: true,
          estimatedCost: true,
        },
        _count: { id: true },
      }),
    ]);

    return {
      totalRequests: totals._count.id,
      totalInputTokens: totals._sum.inputTokens ?? 0,
      totalOutputTokens: totals._sum.outputTokens ?? 0,
      totalDurationMs: totals._sum.durationMs ?? 0,
      totalEstimatedCostUsd: Number(totals._sum.estimatedCost ?? 0),
      recentLogs: logs,
    };
  }

  async getPlatformUsageSummary() {
    return this.prisma.aiUsageLog.groupBy({
      by: ['featureCode', 'modelName'],
      _count: { id: true },
      _sum: {
        inputTokens: true,
        outputTokens: true,
        estimatedCost: true,
      },
    });
  }
}
'@

$moduleUpdated = $existingModule
$moduleImport = "import { AiInferenceService } from './ai-inference.service.js';"
if (-not $moduleUpdated.Contains($moduleImport)) {
    $anchor = "import { AiSessionsService } from './ai-sessions.service.js';"
    if (-not $moduleUpdated.Contains($anchor)) {
        throw 'Preflight failed: unable to locate AiSessionsService import in module. No files were changed.'
    }
    $moduleUpdated = $moduleUpdated.Replace($anchor, $anchor + "`r`n" + $moduleImport)
}
if ($moduleUpdated -notmatch 'providers:\s*\[[^\]]*AiInferenceService') {
    $moduleUpdated = $moduleUpdated.Replace(
        'providers: [AiSessionsService]',
        'providers: [AiSessionsService, AiInferenceService]'
    )
}
if ($moduleUpdated -notmatch 'providers:\s*\[[^\]]*AiInferenceService') {
    throw 'Preflight failed: unable to register AiInferenceService provider. No files were changed.'
}

$controllerUpdated = $existingController.Replace(
    "summary: 'Append a user message to an AI conversation'",
    "summary: 'Send a user message and receive an AI-generated response'"
)

# Backup every target before writing. .env contains secrets and remains local.
$backupTargets = @(
    $dtoPath,
    $servicePath,
    $controllerPath,
    $modulePath,
    '.env'
)
if (Test-Path -LiteralPath '.env.example' -PathType Leaf) {
    $backupTargets += '.env.example'
}
foreach ($relative in $backupTargets) {
    $full = Join-Path $apiRoot $relative
    $backup = $full + '.backup-AI-INTEGRATION-' + $timestamp
    Copy-Item -LiteralPath $full -Destination $backup -Force
    $backups[$relative] = $backup
    Write-Host "Backup created: $backup" -ForegroundColor DarkGray
}

try {
    Write-TargetFile -RelativePath 'src/ai-sessions/dto/ai-sessions.dto.ts' -Content $aiDto
    Write-TargetFile -RelativePath 'src/ai-sessions/ai-inference.service.ts' -Content $inferenceService
    Write-TargetFile -RelativePath 'src/ai-sessions/ai-sessions.service.ts' -Content $aiService
    Write-TargetFile -RelativePath 'src/ai-sessions/ai-sessions.controller.ts' -Content $controllerUpdated
    Write-TargetFile -RelativePath 'src/ai-sessions/ai-sessions.module.ts' -Content $moduleUpdated
    Write-TargetFile -RelativePath '.env' -Content $apiEnvUpdated
    if ($exampleExists) {
        Write-TargetFile -RelativePath '.env.example' -Content $exampleEnvUpdated
    }

    Write-Host ''
    Write-Host 'Running NestJS build...' -ForegroundColor Cyan
    npm run build
    $buildExitCode = $LASTEXITCODE
    if ($buildExitCode -ne 0) {
        throw "NestJS build failed with exit code $buildExitCode. The integration changes will be rolled back."
    }

    $buildPassed = $true
    Write-Host ''
    Write-Host 'NESTJS + FASTAPI INTEGRATION: BUILD PASSED' -ForegroundColor Green
    Write-Host 'The AI message endpoint now persists the student message, calls FastAPI, stores the assistant response, and records usage.' -ForegroundColor Green
    Write-Host 'Configured API-side AI_SERVICE_URL and synchronized AI_INTERNAL_SECRET from the local FastAPI .env.' -ForegroundColor Green
    Write-Host 'No Prisma migration was run.' -ForegroundColor Green
    Write-Host 'Build success confirms compilation only; start both services for runtime verification.' -ForegroundColor Yellow
}
catch {
    Write-Host ''
    Write-Host 'Integration failed. Restoring backed-up files...' -ForegroundColor Red
    foreach ($relative in $backups.Keys) {
        Copy-Item -LiteralPath $backups[$relative] -Destination (Join-Path $apiRoot $relative) -Force
    }
    $newInferencePath = Join-Path $apiRoot 'src/ai-sessions/ai-inference.service.ts'
    if (Test-Path -LiteralPath $newInferencePath -PathType Leaf) {
        Remove-Item -LiteralPath $newInferencePath -Force
    }
    throw
}

if (-not $buildPassed) {
    throw 'Integration did not pass the build gate.'
}
