import { NextRequest, NextResponse } from 'next/server';
import type { Content } from '@google/genai';
import {
  AGENT_FUNCTION_DECLARATIONS,
  executeServerReadTool,
  SERVER_READ_TOOL_NAMES,
  validateToolCallToPlannedAction,
  type PlannedAgentAction,
  type WorkspaceManifest,
} from '@/lib/ai/agent-tools';
import {
  checkAndIncrementDailyQuota,
  createGeminiClient,
  embedTextsServer,
  formatGeminiError,
  getClientQuotaKey,
  isGeminiConfigured,
  runGeminiToolCallingLoop,
} from '@/lib/ai/gemini';
import {
  buildCitationsFromScoredChunks,
  retrieveRelevantChunks,
} from '@/lib/ai/retrieval';
import { aiChatRequestSchema } from '@/lib/validation/schemas';
import type { KnowledgeChunk } from '@/types/workspace';

export const runtime = 'nodejs';

function formatManifestSummary(manifest?: WorkspaceManifest): string {
  if (!manifest) return 'Nenhum manifesto do workspace foi fornecido.';

  const lines: string[] = [];
  if (manifest.currentRoute) {
    lines.push(`Rota atual do utilizador: ${manifest.currentRoute}`);
  }
  if (manifest.activeNotebookId) {
    const activeNb = manifest.notebooks.find(
      (n) => n.id === manifest.activeNotebookId
    );
    if (activeNb) {
      lines.push(`Caderno ativo: "${activeNb.title}" (id: ${activeNb.id})`);
    }
  }
  if (manifest.activePageId) {
    const activePg = manifest.pages.find((p) => p.id === manifest.activePageId);
    if (activePg) {
      lines.push(`Página ativa: "${activePg.title}" (id: ${activePg.id})`);
    }
  }

  lines.push(
    `Cadernos (${manifest.notebooks.length}): ` +
      (manifest.notebooks.length > 0
        ? manifest.notebooks
            .map(
              (n) =>
                `[${n.id}] "${n.title}"${n.archived ? ' (arquivado)' : ''}${
                  n.is_favorite ? ' ★' : ''
                }`
            )
            .join('; ')
        : 'nenhum')
  );

  if (manifest.folders.length > 0) {
    lines.push(
      `Pastas (${manifest.folders.length}): ` +
        manifest.folders
          .map((f) => `[${f.id}] "${f.name}" (caderno: ${f.notebook_id})`)
          .join('; ')
    );
  }

  lines.push(
    `Páginas (${manifest.pages.length}): ` +
      (manifest.pages.length > 0
        ? manifest.pages
            .slice(0, 40)
            .map(
              (p) =>
                `[${p.id}] "${p.title}" (caderno: ${p.notebook_id}, estado: ${p.learning_status})`
            )
            .join('; ')
        : 'nenhuma')
  );

  lines.push(
    `Baralhos de flashcards (${manifest.decks.length}): ` +
      (manifest.decks.length > 0
        ? manifest.decks
            .map(
              (d) =>
                `[${d.id}] "${d.title}" (${d.cardCount} cartões${
                  d.notebook_id ? `, caderno: ${d.notebook_id}` : ''
                })`
            )
            .join('; ')
        : 'nenhum')
  );

  lines.push(
    `Quizzes (${manifest.quizzes.length}): ` +
      (manifest.quizzes.length > 0
        ? manifest.quizzes
            .map(
              (q) =>
                `[${q.id}] "${q.title}" (${q.questionCount} perguntas${
                  q.notebook_id ? `, caderno: ${q.notebook_id}` : ''
                })`
            )
            .join('; ')
        : 'nenhum')
  );

  return lines.join('\n');
}

function buildFallbackSummaryFromActions(actions: PlannedAgentAction[]): string {
  const created = actions.filter((a) => a.riskLevel === 'create');
  const mutated = actions.filter((a) => a.riskLevel === 'mutate');
  const navigated = actions.filter((a) => a.riskLevel === 'navigate');

  const parts: string[] = [];
  if (created.length > 0) {
    parts.push(
      `Executei ${created.length} ação(ões) no teu espaço de trabalho (${created
        .map((a) => a.title)
        .join(', ')}). Usa os botões abaixo para abrir diretamente.`
    );
  }
  if (mutated.length > 0) {
    parts.push(
      `Preparei ${mutated.length} alteração(ões) que aguardam a tua confirmação explícita nos cartões abaixo.`
    );
  }
  if (navigated.length > 0 && created.length === 0 && mutated.length === 0) {
    parts.push('Preparei o atalho de navegação solicitado abaixo.');
  }
  return parts.join('\n\n') || 'Pedido processado.';
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = aiChatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Pedido inválido.' },
        { status: 400 }
      );
    }

    if (!isGeminiConfigured()) {
      return NextResponse.json(
        {
          error:
            'A chave GEMINI_API_KEY não está configurada no servidor. Configura-a em Settings > Secrets para ativar o assistente de IA.',
        },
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

    const { message, contextMode, history, contextChunks, workspaceManifest } =
      parsed.data;

    let citations = [] as ReturnType<typeof buildCitationsFromScoredChunks>;
    let systemInstruction = '';
    let contextualBlock = '';
    let knowledgeBasis: 'general' | 'sources' = 'general';

    const agentInstructions = [
      'CAPACIDADES DE AGENTE INTEGRADO DO STUDY WORKSPACE:',
      '- Podes executar ações reais no espaço de trabalho do utilizador usando as ferramentas declaradas.',
      '- Quando o utilizador pedir para criar um caderno, pasta, página de apontamentos, flashcard individual (add_flashcard), baralho de flashcards, quiz ou navegar/abrir algo, INVOCA SEMPRE as ferramentas correspondentes em vez de apenas responder com texto.',
      '- Podes encadear várias criações sequenciais num único pedido usando "tempRef" (ex.: create_notebook com tempRef "nb_1", seguido de create_page, add_flashcard e/ou create_quiz com notebookRef "nb_1").',
      '- Para editar ou apagar itens existentes, usa update_notebook, edit_page, delete_notebook, delete_page, delete_quiz ou delete_flashcard_deck. A interface mostrará automaticamente um cartão de confirmação ao utilizador — não peças confirmação apenas por texto sem invocar a ferramenta.',
      '- Antes de chamar edit_page numa página existente cujo conteúdo completo ainda não viste, chama primeiro read_page_content para ler a página atual.',
      '- Quando uma ferramenta de escrita ou navegação devolver queued: true, não a voltes a chamar; avança para o passo seguinte da sequência (se houver) ou escreve uma resposta curta e clara em português a resumir o que foi criado (mencionando os botões de acesso direto abaixo) ou o que aguarda confirmação.',
      '',
      'INVENTÁRIO ATUAL DO ESPAÇO DE TRABALHO:',
      formatManifestSummary(workspaceManifest),
    ].join('\n');

    if (contextMode === 'general') {
      knowledgeBasis = 'general';
      systemInstruction = [
        'És o Assistente e Agente Integrado do Study Workspace.',
        'Modo ativo: Conhecimento Geral (sem restrição exclusiva às fontes pessoais, mas com acesso completo às ferramentas do workspace).',
        'Responde em português claro, estruturado com Markdown e exemplos práticos quando útil.',
        'Nunca inventes citações de cadernos ou documentos do utilizador que não existam no inventário.',
        '',
        agentInstructions,
      ].join('\n');
    } else {
      knowledgeBasis = 'sources';
      const normalizedChunks: KnowledgeChunk[] = contextChunks.map((c) => ({
        ...c,
        workspace_id: 'scoped',
        embedding_model: 'gemini-embedding-2',
        embedding_dimensions: 768,
        metadata: c.metadata || {},
        created_at: new Date().toISOString(),
      }));

      const [queryEmbedding] = await embedTextsServer([message]);
      const scored = retrieveRelevantChunks({
        query: message,
        queryEmbedding,
        chunks: normalizedChunks,
        maxResults: 6,
        minScore: 0.08,
      });

      citations = buildCitationsFromScoredChunks(scored);

      if (scored.length === 0) {
        contextualBlock =
          'EXCERTOS RECUPERADOS: Nenhum excerto relevante encontrado no contexto selecionado.';
      } else {
        contextualBlock = scored
          .map((item, idx) => {
            const pageLabel = item.chunk.metadata?.pageNumber
              ? `, p. ${item.chunk.metadata.pageNumber}`
              : '';
            return `[Fonte ${idx + 1}: "${item.chunk.title}"${pageLabel}]\n${item.chunk.content}`;
          })
          .join('\n\n---\n\n');
      }

      systemInstruction = [
        'És o Assistente Contextual e Agente Integrado do Study Workspace.',
        'REGRAS DE PROVENIÊNCIA PARA RESPOSTAS E GERAÇÃO DE ESTUDO:',
        '1. Ao responder a perguntas de estudo ou gerar páginas/flashcards/quizzes sobre o material selecionado, fundamenta o conteúdo nos excertos fornecidos em "EXCERTOS RECUPERADOS" e cita com [Fonte N] sempre que aplicável.',
        '2. Se o pedido for apenas uma pergunta sobre as fontes e os excertos não contiverem informação suficiente, diz claramente: "As fontes selecionadas não contêm evidência suficiente para responder a esta pergunta." e sugere mudar para o modo Geral ou selecionar outras fontes.',
        '3. Nunca inventes citações, números de página ou factos fora dos excertos.',
        '4. Responde em português claro e bem formatado em Markdown.',
        '',
        agentInstructions,
      ].join('\n');
    }

    const ai = createGeminiClient();
    const cleanHistory: Content[] = history
      .filter((h) => h.content.trim().length > 0)
      .map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content.trim() }],
      }));
    while (cleanHistory.length > 0 && cleanHistory[0].role !== 'user') {
      cleanHistory.shift();
    }

    const conversationContents: Content[] = [
      ...cleanHistory,
      {
        role: 'user',
        parts: [
          {
            text:
              contextMode === 'general'
                ? message
                : `${contextualBlock}\n\nPEDIDO DO ESTUDANTE:\n${message}`,
          },
        ],
      },
    ];

    const {
      text: finalText,
      model: usedModel,
      actions: plannedActions,
    } = await runGeminiToolCallingLoop<PlannedAgentAction>(ai, {
      contents: conversationContents,
      systemInstruction,
      functionDeclarations: AGENT_FUNCTION_DECLARATIONS,
      maxSteps: 6,
      buildFallbackSummary: buildFallbackSummaryFromActions,
      dispatchToolCall: (toolName, callArgs) => {
        if (SERVER_READ_TOOL_NAMES.has(toolName)) {
          return {
            kind: 'read',
            functionResponse: executeServerReadTool(
              toolName,
              callArgs,
              workspaceManifest
            ),
          };
        }

        const planned = validateToolCallToPlannedAction(
          toolName,
          callArgs,
          workspaceManifest
        );
        if (planned) {
          return {
            kind: 'action',
            plannedAction: planned,
            functionResponse: {
              queued: true,
              actionId: planned.id,
              riskLevel: planned.riskLevel,
              title: planned.title,
              tempRef: planned.tempRef || null,
              instruction:
                planned.riskLevel === 'mutate'
                  ? 'Ação colocada em espera para confirmação explícita do utilizador. Resume o que propuseste sem voltar a chamar esta ferramenta.'
                  : 'Ação preparada para execução sequencial imediata no espaço de trabalho com botão de abertura. Podes continuar para o passo seguinte ou confirmar brevemente ao utilizador sem voltar a chamar esta ferramenta.',
            },
          };
        }

        return {
          kind: 'error',
          functionResponse: {
            queued: false,
            error:
              'Argumentos inválidos ou insuficientes para executar esta ação.',
          },
        };
      },
    });

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: 'meta',
                citations,
                knowledge_basis: knowledgeBasis,
                model: usedModel,
                remainingQuota: quota.remaining,
                quota: quotaStatus,
              })}\n\n`
            )
          );

          if (!finalText.trim() && plannedActions.length === 0) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  type: 'error',
                  error:
                    'O modelo de IA devolveu uma resposta vazia. Tenta reformular a mensagem ou iniciar uma nova conversa.',
                })}\n\n`
              )
            );
            controller.close();
            return;
          }

          if (plannedActions.length > 0) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  type: 'actions',
                  actions: plannedActions,
                })}\n\n`
              )
            );
          }

          if (finalText) {
            // Stream in natural short chunks so the UI renders fluidly
            const chunkSize = 48;
            for (let i = 0; i < finalText.length; i += chunkSize) {
              const slice = finalText.slice(i, i + chunkSize);
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ type: 'delta', text: slice })}\n\n`
                )
              );
            }
          }

          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`)
          );
          controller.close();
        } catch (err) {
          const formatted = formatGeminiError(err);
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'error', error: formatted.message })}\n\n`
            )
          );
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (error) {
    const formatted = formatGeminiError(error);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
