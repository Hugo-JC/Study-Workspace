import { GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';

export const DEFAULT_TEXT_MODEL = process.env.AI_MODEL || 'gemini-4-hydrogen';
export const FALLBACK_TEXT_MODEL = 'gemini-3.1-flash-lite';
export const DEFAULT_EMBEDDING_MODEL =
  process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-2';
export const DEFAULT_EMBEDDING_DIMENSIONS = Number(
  process.env.GEMINI_EMBEDDING_DIMENSIONS || 768
);
export const AI_DAILY_REQUEST_LIMIT = Number(
  process.env.AI_DAILY_REQUEST_LIMIT || 60
);

export function isGeminiConfigured(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0
  );
}

export function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim().length === 0) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getRawErrorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return 'Erro desconhecido';
  }
}

function isRetryableUpstreamError(error: unknown): boolean {
  const raw = getRawErrorText(error).toLowerCase();
  return (
    raw.includes('503') ||
    raw.includes('unavailable') ||
    raw.includes('high demand') ||
    raw.includes('overloaded') ||
    raw.includes('500') ||
    raw.includes('internal') ||
    raw.includes('econnreset') ||
    raw.includes('etimedout')
  );
}

function isModelNotFoundError(error: unknown): boolean {
  const raw = getRawErrorText(error).toLowerCase();
  return raw.includes('404') || raw.includes('not_found');
}

export function formatGeminiError(error: unknown): {
  status: number;
  message: string;
} {
  const raw = getRawErrorText(error);
  const lower = raw.toLowerCase();

  if (lower.includes('gemini_api_key_missing')) {
    return {
      status: 503,
      message:
        'A chave GEMINI_API_KEY não está configurada no servidor. Verifica as Secrets em Settings > Secrets.',
    };
  }
  if (
    lower.includes('403') ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid')
  ) {
    return {
      status: 403,
      message:
        'A chave GEMINI_API_KEY está inválida ou sem permissões. Verifica a configuração em Settings > Secrets.',
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted')) {
    return {
      status: 429,
      message:
        'Limite de pedidos da API Gemini atingido temporariamente. Aguarda alguns segundos e tenta novamente.',
    };
  }
  if (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand')
  ) {
    return {
      status: 503,
      message:
        'Os modelos do Gemini estão com procura elevada neste momento. Tenta novamente dentro de instantes.',
    };
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 404,
      message:
        'O modelo de IA configurado não está disponível neste momento.',
    };
  }
  return {
    status: 500,
    message: 'Não foi possível concluir o pedido de IA. Tenta novamente.',
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParameters, 'model'> & { model?: string }
): Promise<{ response: GenerateContentResponse; model: string }> {
  const primaryModel = params.model || DEFAULT_TEXT_MODEL;
  const candidates =
    primaryModel === FALLBACK_TEXT_MODEL
      ? [primaryModel]
      : [primaryModel, FALLBACK_TEXT_MODEL];

  let lastError: unknown;
  for (const model of candidates) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          ...params,
          model,
        });
        return { response, model };
      } catch (err) {
        lastError = err;
        if (isModelNotFoundError(err)) break;
        if (!isRetryableUpstreamError(err)) throw err;
        if (attempt === 0) await sleep(450);
      }
    }
  }
  throw lastError;
}

export async function generateContentStreamWithRetry(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParameters, 'model'> & { model?: string }
): Promise<{
  stream: AsyncGenerator<GenerateContentResponse>;
  model: string;
}> {
  const primaryModel = params.model || DEFAULT_TEXT_MODEL;
  const candidates =
    primaryModel === FALLBACK_TEXT_MODEL
      ? [primaryModel]
      : [primaryModel, FALLBACK_TEXT_MODEL];

  let lastError: unknown;
  for (const model of candidates) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const stream = await ai.models.generateContentStream({
          ...params,
          model,
        });
        return { stream, model };
      } catch (err) {
        lastError = err;
        if (isModelNotFoundError(err)) break;
        if (!isRetryableUpstreamError(err)) throw err;
        if (attempt === 0) await sleep(450);
      }
    }
  }
  throw lastError;
}

// Simple server-side daily rate-limiter per client key
const dailyUsageStore = new Map<string, { date: string; count: number }>();

export function checkAndIncrementDailyQuota(clientKey: string): {
  allowed: boolean;
  remaining: number;
  limit: number;
} {
  const today = new Date().toISOString().slice(0, 10);
  const existing = dailyUsageStore.get(clientKey);
  if (!existing || existing.date !== today) {
    dailyUsageStore.set(clientKey, { date: today, count: 1 });
    return {
      allowed: true,
      remaining: Math.max(0, AI_DAILY_REQUEST_LIMIT - 1),
      limit: AI_DAILY_REQUEST_LIMIT,
    };
  }
  if (existing.count >= AI_DAILY_REQUEST_LIMIT) {
    return {
      allowed: false,
      remaining: 0,
      limit: AI_DAILY_REQUEST_LIMIT,
    };
  }
  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, AI_DAILY_REQUEST_LIMIT - existing.count),
    limit: AI_DAILY_REQUEST_LIMIT,
  };
}

export async function embedTextsServer(texts: string[]): Promise<(number[] | null)[]> {
  if (!isGeminiConfigured() || texts.length === 0) {
    return texts.map(() => null);
  }
  try {
    const ai = createGeminiClient();
    const results: (number[] | null)[] = [];
    for (const text of texts) {
      const response = await ai.models.embedContent({
        model: DEFAULT_EMBEDDING_MODEL,
        contents: text.slice(0, 8000),
        config: {
          outputDimensionality: DEFAULT_EMBEDDING_DIMENSIONS,
        },
      });
      const values = response.embeddings?.[0]?.values ?? null;
      results.push(values);
    }
    return results;
  } catch {
    return texts.map(() => null);
  }
}
