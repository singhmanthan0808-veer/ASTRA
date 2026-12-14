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