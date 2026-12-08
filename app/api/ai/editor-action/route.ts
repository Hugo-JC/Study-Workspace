import { NextRequest, NextResponse } from 'next/server';
import { ThinkingLevel } from '@google/genai';
import {
  checkAndIncrementDailyQuota,
  createGeminiClient,
  formatGeminiError,
  generateContentWithRetry,
  getClientQuotaKey,
  isGeminiConfigured,
} from '@/lib/ai/gemini';
import { editorAiActionSchema } from '@/lib/validation/schemas';
import { readJsonWithLimit, verifySameOrigin } from '@/lib/security/request';

export const runtime = 'nodejs';

const ACTION_PROMPTS: Record<string, string> = {
  explain: 'Explica o conceito selecionado de forma clara e pedagógica, sem perder rigor.',
  simplify: 'Reescreve o excerto selecionado numa linguagem mais simples e direta.',
  summarize: 'Resume os pontos essenciais do excerto selecionado em tópicos curtos.',
  examples: 'Apresenta 2 exemplos concretos e práticos para ilustrar o excerto selecionado.',
  questions: 'Cria 3 perguntas de autoavaliação baseadas no excerto selecionado.',
  improve: 'Melhora a clareza, fluidez e estrutura do texto selecionado mantendo o significado.',
};

export async function POST(req: NextRequest) {
  try {
    const originErr = verifySameOrigin(req);
    if (originErr) return originErr;

    const jsonResult = await readJsonWithLimit(req, 128_000);
    if (!jsonResult.ok) return jsonResult.response;

    const parsed = editorAiActionSchema.safeParse(jsonResult.data);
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

    const { action, selectedText, pageTitle } = parsed.data;
    const ai = createGeminiClient();
    const { response, model } = await generateContentWithRetry(ai, {
      contents: `Página: "${pageTitle || 'Sem título'}"\n\nTexto selecionado:\n${selectedText}`,
      config: {
        systemInstruction: `${ACTION_PROMPTS[action]} Responde apenas com o texto sugerido pronto para o estudante rever.`,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    return NextResponse.json({
      suggestion: (response.text || '').trim(),
      model,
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
