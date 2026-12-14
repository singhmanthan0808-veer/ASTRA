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