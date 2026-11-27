import {
  GoogleGenAI,
  type Content,
  type FunctionDeclaration,
  type GenerateContentParameters,
  type GenerateContentResponse,
  type Part,
} from '@google/genai';

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw || raw.trim().length === 0) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export const DEFAULT_TEXT_MODEL =
  process.env.AI_MODEL?.trim() || 'gemini-4-hydrogen';
export const FALLBACK_TEXT_MODEL = 'gemini-3.1-flash-lite';
export const DEFAULT_EMBEDDING_MODEL =
  process.env.GEMINI_EMBEDDING_MODEL?.trim() || 'gemini-embedding-2';
export const DEFAULT_EMBEDDING_DIMENSIONS = parsePositiveInt(
  process.env.GEMINI_EMBEDDING_DIMENSIONS,
  768
);
export const AI_DAILY_REQUEST_LIMIT = parsePositiveInt(
  process.env.AI_DAILY_REQUEST_LIMIT,
  60
);

export function isGeminiConfigured(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0
  );
}

export function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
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
  console.error('[Gemini API]', raw);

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
  if (lower.includes('empty_model_response')) {
    return {
      status: 502,
      message:
        'O modelo de IA devolveu uma resposta vazia. Tenta reformular a mensagem ou iniciar uma nova conversa.',
    };
  }
  if (lower.includes('400') || lower.includes('invalid_argument')) {
    return {
      status: 400,
      message:
        'O pedido enviado ao modelo de IA não foi aceite. Tenta iniciar uma nova conversa ou simplificar o pedido.',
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

export interface GeminiToolCallDispatchResult<TAction = unknown> {
  kind: 'read' | 'action' | 'error';
  functionResponse: Record<string, unknown>;
  plannedAction?: TAction;
}

export interface GeminiToolCallingOptions<TAction = unknown> {
  contents: Content[];
  systemInstruction: string;
  functionDeclarations: FunctionDeclaration[];
  model?: string;
  maxSteps?: number;
  dispatchToolCall: (
    name: string,
    args: Record<string, unknown>
  ) => Promise<GeminiToolCallDispatchResult<TAction>> | GeminiToolCallDispatchResult<TAction>;
  buildFallbackSummary?: (actions: TAction[]) => string;
}

export interface GeminiToolCallingResponse<TAction = unknown> {
  text: string;
  model: string;
  actions: TAction[];
  steps: number;
}

function extractResponseText(response: GenerateContentResponse): string {
  const direct = (response.text || '').trim();
  if (direct) return direct;

  const parts = response.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';

  return parts
    .filter(
      (part) =>
        typeof part.text === 'string' &&
        part.text.trim().length > 0 &&
        !(part as { thought?: boolean }).thought
    )
    .map((part) => part.text as string)
    .join('')
    .trim();
}

export async function runGeminiToolCallingLoop<TAction = unknown>(
  ai: GoogleGenAI,
  options: GeminiToolCallingOptions<TAction>
): Promise<GeminiToolCallingResponse<TAction>> {
  const maxSteps = options.maxSteps ?? 6;
  const conversationContents: Content[] = [...options.contents];
  const actions: TAction[] = [];
  let finalText = '';
  let usedModel = options.model || DEFAULT_TEXT_MODEL;
  let stepsExecuted = 0;

  for (let step = 0; step < maxSteps; step += 1) {
    stepsExecuted = step + 1;
    const { response, model } = await generateContentWithRetry(ai, {
      model: options.model,
      contents: conversationContents,
      config: {
        systemInstruction: options.systemInstruction,
        tools: [{ functionDeclarations: options.functionDeclarations }],
      },
    });
    usedModel = model;

    const functionCalls = response.functionCalls;
    if (!functionCalls || functionCalls.length === 0) {
      finalText = extractResponseText(response);

      // If tool-calling turn ended with empty text (e.g. MALFORMED_FUNCTION_CALL),
      // retry once without tool declarations to obtain a direct text answer.
      if (!finalText && actions.length === 0) {
        const fallbackRes = await generateContentWithRetry(ai, {
          model: options.model,
          contents: conversationContents,
          config: {
            systemInstruction: options.systemInstruction,
          },
        });
        usedModel = fallbackRes.model;
        finalText = extractResponseText(fallbackRes.response);
      }
      break;
    }

    const modelContent = response.candidates?.[0]?.content;
    if (modelContent) {
      conversationContents.push(modelContent);
    }

    const responseParts: Part[] = [];
    let hadReadTool = false;

    for (const call of functionCalls) {
      const toolName = call.name || '';
      const callArgs =
        call.args && typeof call.args === 'object'
          ? (call.args as Record<string, unknown>)
          : {};

      const dispatched = await options.dispatchToolCall(toolName, callArgs);
      if (dispatched.kind === 'read') {
        hadReadTool = true;
      } else if (dispatched.kind === 'action' && dispatched.plannedAction !== undefined) {
        actions.push(dispatched.plannedAction);
      }

      responseParts.push({
        functionResponse: {
          id: call.id,
          name: toolName,
          response: dispatched.functionResponse,
        },
      });
    }

    conversationContents.push({
      role: 'user',
      parts: responseParts,
    });

    if (step === maxSteps - 1 && !finalText) {
      if (hadReadTool && actions.length === 0) {
        const finalRes = await generateContentWithRetry(ai, {
          model: options.model,
          contents: conversationContents,
          config: {
            systemInstruction: options.systemInstruction,
          },
        });
        usedModel = finalRes.model;
        finalText = extractResponseText(finalRes.response);
      } else if (options.buildFallbackSummary) {
        finalText = options.buildFallbackSummary(actions);
      }
    }
  }

  if (!finalText && actions.length > 0 && options.buildFallbackSummary) {
    finalText = options.buildFallbackSummary(actions);
  }

  if (!finalText && actions.length === 0) {
    throw new Error('EMPTY_MODEL_RESPONSE');
  }

  return {
    text: finalText,
    model: usedModel,
    actions,
    steps: stepsExecuted,
  };
}

// Simple server-side daily rate-limiter per client key
const dailyUsageStore = new Map<string, { date: string; count: number }>();

export interface DailyQuotaStatus {
  used: number;
  limit: number;
  remaining: number;
  exceeded: boolean;
  date: string;
}

export function getClientQuotaKey(headers: Headers): string {
  return (
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local-student'
  );
}

export function getDailyQuotaStatus(clientKey: string): DailyQuotaStatus {
  const today = new Date().toISOString().slice(0, 10);
  const existing = dailyUsageStore.get(clientKey);
  const used = existing && existing.date === today ? existing.count : 0;
  const remaining = Math.max(0, AI_DAILY_REQUEST_LIMIT - used);
  return {
    used,
    limit: AI_DAILY_REQUEST_LIMIT,
    remaining,
    exceeded: used >= AI_DAILY_REQUEST_LIMIT,
    date: today,
  };
}

export function checkAndIncrementDailyQuota(clientKey: string): {
  allowed: boolean;
  used: number;
  remaining: number;
  limit: number;
  date: string;
} {
  const today = new Date().toISOString().slice(0, 10);
  const existing = dailyUsageStore.get(clientKey);
  if (!existing || existing.date !== today) {
    dailyUsageStore.set(clientKey, { date: today, count: 1 });
    return {
      allowed: true,
      used: 1,
      remaining: Math.max(0, AI_DAILY_REQUEST_LIMIT - 1),
      limit: AI_DAILY_REQUEST_LIMIT,
      date: today,
    };
  }
  if (existing.count >= AI_DAILY_REQUEST_LIMIT) {
    return {
      allowed: false,
      used: existing.count,
      remaining: 0,
      limit: AI_DAILY_REQUEST_LIMIT,
      date: today,
    };
  }
  existing.count += 1;
  return {
    allowed: true,
    used: existing.count,
    remaining: Math.max(0, AI_DAILY_REQUEST_LIMIT - existing.count),
    limit: AI_DAILY_REQUEST_LIMIT,
    date: today,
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
