import { NextRequest, NextResponse } from 'next/server';
import { ThinkingLevel, Type } from '@google/genai';
import {
  checkAndIncrementDailyQuota,
  createGeminiClient,
  formatGeminiError,
  generateContentWithRetry,
  getClientQuotaKey,
  isGeminiConfigured,
} from '@/lib/ai/gemini';
import { studyGenerateRequestSchema } from '@/lib/validation/schemas';
import { readJsonWithLimit, verifySameOrigin } from '@/lib/security/request';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const originErr = verifySameOrigin(req);
    if (originErr) return originErr;

    const jsonResult = await readJsonWithLimit(req, 256_000);
    if (!jsonResult.ok) return jsonResult.response;

    const parsed = studyGenerateRequestSchema.safeParse(jsonResult.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Pedido inválido.' },
        { status: 400 }
      );
    }

    if (!isGeminiConfigured()) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY não configurada no servidor.' },
        { status: 503 }
      );
    }

    const clientKey = getClientQuotaKey(req.headers);
    const quota = checkAndIncrementDailyQuota(clientKey);
    const quotaStatus = {
      used: quota.used,
      limit: quota.limit,
      remaining: quota.remaining,
      exceeded: quota.remaining === 0,
      date: quota.date,
    };
    if (!quota.allowed) {
      return NextResponse.json(
        {
          error: `Limite diário de ${quota.limit} pedidos de IA atingido (${quota.used}/${quota.limit}). Podes continuar a usar cadernos, biblioteca e flashcards normalmente.`,
          quotaExceeded: true,
          quota: quotaStatus,
        },
        { status: 429 }
      );
    }

    const { kind, title, sourceText, count } = parsed.data;
    const ai = createGeminiClient();

    if (kind === 'flashcards') {
      const { response } = await generateContentWithRetry(ai, {
        contents: `Material de estudo "${title}":\n\n${sourceText}`,
        config: {
          systemInstruction: `Cria exatamente ${count} flashcards de estudo ativo em português com base exclusiva no material fornecido. Cada flashcard deve testar um conceito claro, com frente concisa (pergunta) e verso objetivo (resposta).`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              flashcards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    front: { type: Type.STRING },
                    back: { type: Type.STRING },
                  },
                  required: ['front', 'back'],
                },
              },
            },
            required: ['flashcards'],
          },
        },
      });

      const data = JSON.parse((response.text ?? '{"flashcards":[]}').trim());
      return NextResponse.json({
        kind: 'flashcards',
        title,
        flashcards: Array.isArray(data.flashcards) ? data.flashcards : [],
        quota: quotaStatus,
      });
    }

    const { response } = await generateContentWithRetry(ai, {
      contents: `Material de estudo "${title}":\n\n${sourceText}`,
      config: {
        systemInstruction: `Cria exatamente ${count} perguntas de quiz em português com base exclusiva no material fornecido. Alterna entre "multiple_choice" (4 opções), "true_false" (opções ["Verdadeiro","Falso"]) e "short_answer" (opções []). Inclui answer_key exato e explanation pedagógica curta.`,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question_type: {
                    type: Type.STRING,
                    enum: ['multiple_choice', 'true_false', 'short_answer'],
                  },
                  prompt: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  answer_key: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
                required: [
                  'question_type',
                  'prompt',
                  'options',
                  'answer_key',
                  'explanation',
                ],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const data = JSON.parse((response.text ?? '{"questions":[]}').trim());
    return NextResponse.json({
      kind: 'quiz',
      title,
      questions: Array.isArray(data.questions) ? data.questions : [],
      quota: quotaStatus,
    });
  } catch (error) {
    const formatted = formatGeminiError(error);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
