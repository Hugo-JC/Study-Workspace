import {
  GoogleGenAI,
  ThinkingLevel,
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

const SUPPORTED_TEXT_MODELS = new Set([
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
  'gemini-4-neon',
  'gemini-4-carbon',
  'gemini-4-argon',
]);

const ENV_TEXT_MODEL = process.env.AI_MODEL?.trim();

export const DEFAULT_TEXT_MODEL =
  ENV_TEXT_MODEL && SUPPORTED_TEXT_MODELS.has(ENV_TEXT_MODEL)
    ? ENV_TEXT_MODEL
    : 'gemini-3.1-flash-lite';
export const FALLBACK_TEXT_MODEL =
  DEFAULT_TEXT_MODEL === 'gemini-3.1-flash-lite'
    ? 'gemini-4-hydrogen'
    : 'gemini-3.1-flash-lite';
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

const cachedClients = new Map<string, GoogleGenAI>();

export function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  const existing = cachedClients.get(apiKey);
  if (existing) return existing;

  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  cachedClients.set(apiKey, client);
  return client;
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
    raw.includes('upstream_timeout') ||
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
    lower.includes('upstream_timeout') ||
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

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('UPSTREAM_TIMEOUT')), timeoutMs);
    promise.then(
      (val) => {
        if (timer) clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        if (timer) clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function withModelThinkingConfig(
  model: string,
  config: GenerateContentParameters['config'] | undefined,
  preferredLevel?: ThinkingLevel
): GenerateContentParameters['config'] {
  if (!config) return undefined;
  if (model === 'gemini-3.1-flash-lite') {
    return {
      ...config,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
    };
  }
  if (preferredLevel) {
    return {
      ...config,
      thinkingConfig: {
        thinkingLevel:
          preferredLevel === ThinkingLevel.MINIMAL
            ? ThinkingLevel.LOW
            : preferredLevel,
      },
    };
  }
  return config;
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
    const isPrimaryWithFallback =
      candidates.length > 1 && model === primaryModel;
    const maxAttempts = isPrimaryWithFallback ? 1 : 2;
    const timeoutMs = isPrimaryWithFallback ? 7000 : 16000;
    const adjustedConfig = withModelThinkingConfig(
      model,
      params.config,
      params.config?.thinkingConfig?.thinkingLevel
    );

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            ...params,
            config: adjustedConfig,
            model,
          }),
          timeoutMs
        );
        return { response, model };
      } catch (err) {
        lastError = err;
        if (isModelNotFoundError(err)) break;
        if (!isRetryableUpstreamError(err)) throw err;
        if (attempt < maxAttempts - 1) await sleep(300);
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
    const isPrimaryWithFallback =
      candidates.length > 1 && model === primaryModel;
    const maxAttempts = isPrimaryWithFallback ? 1 : 2;
    const timeoutMs = isPrimaryWithFallback ? 6500 : 16000;
    const adjustedConfig = withModelThinkingConfig(
      model,
      params.config,
      params.config?.thinkingConfig?.thinkingLevel
    );

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const rawStream = await withTimeout(
          ai.models.generateContentStream({
            ...params,
            config: adjustedConfig,
            model,
          }),
          timeoutMs
        );
        const iterator = rawStream[Symbol.asyncIterator]();
        const first = await withTimeout(iterator.next(), timeoutMs);

        async function* wrapStream(): AsyncGenerator<GenerateContentResponse> {
          if (!first.done && first.value) {
            yield first.value;
          }
          if (first.done) return;
          while (true) {
            const next = await withTimeout(iterator.next(), 15000);
            if (next.done) break;
            if (next.value) yield next.value;
          }
        }

        return { stream: wrapStream(), model };
      } catch (err) {
        lastError = err;
        if (isModelNotFoundError(err)) break;
        if (!isRetryableUpstreamError(err)) throw err;
        if (attempt < maxAttempts - 1) await sleep(300);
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
  thinkingLevel?: ThinkingLevel;
  onTextDelta?: (textDelta: string) => void;
  onActions?: (stepActions: TAction[]) => void;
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

function appendStreamPart(parts: Part[], incoming: Part) {
  const rec = incoming as Record<string, unknown>;
  const isPlainText =
    typeof incoming.text === 'string' &&
    !rec.thought &&
    !rec.thoughtSignature &&
    !rec.functionCall;

  if (isPlainText && parts.length > 0) {
    const last = parts[parts.length - 1] as Record<string, unknown>;
    const lastIsPlainText =
      typeof last.text === 'string' &&
      !last.thought &&
      !last.thoughtSignature &&
      !last.functionCall;
    if (lastIsPlainText) {
      last.text = `${last.text as string}${incoming.text}`;
      return;
    }
  }
  parts.push(incoming);
}

async function collectStreamedTurn(
  stream: AsyncGenerator<GenerateContentResponse>,
  onTextChunk: (delta: string) => void
): Promise<{
  text: string;
  parts: Part[];
  functionCalls: NonNullable<GenerateContentResponse['functionCalls']>;
}> {
  const parts: Part[] = [];
  const functionCalls: NonNullable<GenerateContentResponse['functionCalls']> = [];
  let text = '';

  for await (const chunk of stream) {
    const candidateParts = chunk.candidates?.[0]?.content?.parts;
    let chunkHadTextPart = false;

    if (Array.isArray(candidateParts) && candidateParts.length > 0) {
      for (const part of candidateParts) {
        appendStreamPart(parts, part);
        if (
          typeof part.text === 'string' &&
          part.text.length > 0 &&
          !(part as { thought?: boolean }).thought
        ) {
          chunkHadTextPart = true;
          text += part.text;
          onTextChunk(part.text);
        }
      }
    }

    if (!chunkHadTextPart && typeof chunk.text === 'string' && chunk.text.length > 0) {
      text += chunk.text;
      appendStreamPart(parts, { text: chunk.text });
      onTextChunk(chunk.text);
    }

    if (Array.isArray(chunk.functionCalls) && chunk.functionCalls.length > 0) {
      functionCalls.push(...chunk.functionCalls);
    }
  }

  return { text, parts, functionCalls };
}

export async function runGeminiToolCallingLoop<TAction = unknown>(
  ai: GoogleGenAI,
  options: GeminiToolCallingOptions<TAction>
): Promise<GeminiToolCallingResponse<TAction>> {
  const maxSteps = options.maxSteps ?? 5;
  const thinkingLevel = options.thinkingLevel ?? ThinkingLevel.LOW;
  const conversationContents: Content[] = [...options.contents];
  const actions: TAction[] = [];
  const textSegments: string[] = [];
  let usedModel = options.model || DEFAULT_TEXT_MODEL;
  let stickyModel = options.model;
  let stepsExecuted = 0;
  let emittedAnyText = false;

  const createStepDeltaEmitter = () => {
    let emittedInStep = false;
    return (delta: string) => {
      if (!delta) return;
      if (!emittedInStep && emittedAnyText) {
        options.onTextDelta?.('\n\n');
      }
      emittedInStep = true;
      emittedAnyText = true;
      options.onTextDelta?.(delta);
    };
  };

  for (let step = 0; step < maxSteps; step += 1) {
    stepsExecuted = step + 1;
    const { stream, model } = await generateContentStreamWithRetry(ai, {
      model: stickyModel,
      contents: conversationContents,
      config: {
        systemInstruction: options.systemInstruction,
        tools: [{ functionDeclarations: options.functionDeclarations }],
        thinkingConfig: { thinkingLevel },
      },
    });
    usedModel = model;
    stickyModel = model;

    const turn = await collectStreamedTurn(stream, createStepDeltaEmitter());
    if (turn.text.trim()) {
      textSegments.push(turn.text.trim());
    }

    if (turn.functionCalls.length === 0) {
      if (textSegments.length === 0 && actions.length === 0) {
        const fallback = await generateContentStreamWithRetry(ai, {
          model: stickyModel,
          contents: conversationContents,
          config: {
            systemInstruction: options.systemInstruction,
            thinkingConfig: { thinkingLevel },
          },
        });
        usedModel = fallback.model;
        stickyModel = fallback.model;
        const fallbackTurn = await collectStreamedTurn(
          fallback.stream,
          createStepDeltaEmitter()
        );
        if (fallbackTurn.text.trim()) {
          textSegments.push(fallbackTurn.text.trim());
        }
      }
      break;
    }

    const modelParts =
      turn.parts.length > 0
        ? turn.parts
        : turn.functionCalls.map((call) => ({ functionCall: call }));

    conversationContents.push({
      role: 'model',
      parts: modelParts,
    });

    const dispatchedList = await Promise.all(
      turn.functionCalls.map(async (call) => {
        const toolName = call.name || '';
        const callArgs =
          call.args && typeof call.args === 'object'
            ? (call.args as Record<string, unknown>)
            : {};
        const dispatched = await options.dispatchToolCall(toolName, callArgs);
        return { call, toolName, dispatched };
      })
    );

    const responseParts: Part[] = [];
    const stepActions: TAction[] = [];
    let hadReadTool = false;

    for (const { call, toolName, dispatched } of dispatchedList) {
      if (dispatched.kind === 'read') {
        hadReadTool = true;
      } else if (dispatched.kind === 'action' && dispatched.plannedAction !== undefined) {
        actions.push(dispatched.plannedAction);
        stepActions.push(dispatched.plannedAction);
      }

      responseParts.push({
        functionResponse: {
          id: call.id,
          name: toolName,
          response: dispatched.functionResponse,
        },
      });
    }

    if (stepActions.length > 0) {
      options.onActions?.(stepActions);
    }

    conversationContents.push({
      role: 'user',
      parts: responseParts,
    });

    if (step === maxSteps - 1 && textSegments.length === 0) {
      if (hadReadTool && actions.length === 0) {
        const finalStream = await generateContentStreamWithRetry(ai, {
          model: stickyModel,
          contents: conversationContents,
          config: {
            systemInstruction: options.systemInstruction,
            thinkingConfig: { thinkingLevel },
          },
        });
        usedModel = finalStream.model;
        const finalTurn = await collectStreamedTurn(
          finalStream.stream,
          createStepDeltaEmitter()
        );
        if (finalTurn.text.trim()) {
          textSegments.push(finalTurn.text.trim());
        }
      } else if (options.buildFallbackSummary) {
        const summary = options.buildFallbackSummary(actions);
        if (summary) {
          textSegments.push(summary);
          createStepDeltaEmitter()(summary);
        }
      }
    }
  }

  if (textSegments.length === 0 && actions.length > 0 && options.buildFallbackSummary) {
    const summary = options.buildFallbackSummary(actions);
    if (summary) {
      textSegments.push(summary);
      createStepDeltaEmitter()(summary);
    }
  }

  const finalText = textSegments.join('\n\n').trim();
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
    const results: (number[] | null)[] = new Array(texts.length).fill(null);
    const concurrency = 6;

    for (let i = 0; i < texts.length; i += concurrency) {
      const slice = texts.slice(i, i + concurrency);
      const batch = await Promise.all(
        slice.map(async (text) => {
          try {
            const response = await withTimeout(
              ai.models.embedContent({
                model: DEFAULT_EMBEDDING_MODEL,
                contents: text.slice(0, 8000),
                config: {
                  outputDimensionality: DEFAULT_EMBEDDING_DIMENSIONS,
                },
              }),
              8000
            );
            return response.embeddings?.[0]?.values ?? null;
          } catch {
            return null;
          }
        })
      );
      batch.forEach((vec, offset) => {
        results[i + offset] = vec;
      });
    }
    return results;
  } catch {
    return texts.map(() => null);
  }
}
