import { NextRequest, NextResponse } from 'next/server';
import { ThinkingLevel } from '@google/genai';
import {
  checkAndIncrementDailyQuota,
  createGeminiClient,
  formatGeminiError,
  generateContentWithRetry,
  isGeminiConfigured,
} from '@/lib/ai/gemini';
import { editorAiActionSchema } from '@/lib/validation/schemas';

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
    const body = await req.json();
    const parsed = editorAiActionSchema.safeParse(body);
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

    const clientKey =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local-student';
    const quota = checkAndIncrementDailyQuota(clientKey);
    if (!quota.allowed) {
      return NextResponse.json(
        { error: 'Limite diário de pedidos de IA atingido.' },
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
    });
  } catch (error) {
    const formatted = formatGeminiError(error);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
