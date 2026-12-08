import { NextRequest, NextResponse } from 'next/server';
import { ThinkingLevel, type Content } from '@google/genai';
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
  DEFAULT_TEXT_MODEL,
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
import { readJsonWithLimit, verifySameOrigin } from '@/lib/security/request';
import type { KnowledgeChunk } from '@/types/workspace';

export const runtime = 'nodejs';

function formatManifestSummary(manifest?: WorkspaceManifest): string {
  if (!manifest) return 'Nenhum manifesto do workspace foi fornecido.';

  const lines: string[] = [];
  if (manifest.currentRoute) {
    lines.push(`Rota atual: ${manifest.currentRoute}`);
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
    const originErr = verifySameOrigin(req);
    if (originErr) return originErr;

    const jsonResult = await readJsonWithLimit(req, 1_500_000);
    if (!jsonResult.ok) return jsonResult.response;

    const parsed = aiChatRequestSchema.safeParse(jsonResult.data);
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

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        const sendEvent = (payload: Record<string, unknown>) => {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
          );
        };

        try {
          let citations = [] as ReturnType<typeof buildCitationsFromScoredChunks>;
          let systemInstruction = '';
          let contextualBlock = '';
          let knowledgeBasis: 'general' | 'sources' = 'general';

          const agentInstructions = [
            'CAPACIDADES DE AGENTE INTEGRADO DO STUDY WORKSPACE:',
            '- Executa ações reais no workspace usando as ferramentas declaradas.',
            '- Quando o utilizador pedir para criar caderno, pasta, página, flashcard individual (add_flashcard), baralho, quiz ou navegar/abrir algo, INVOCA SEMPRE as ferramentas correspondentes em vez de responder apenas com texto.',
            '- VELOCIDADE E ENCADEAMENTO NUM ÚNICO TURNO: Quando um pedido envolver várias criações seguidas (ex.: criar caderno + página + flashcards + quiz + atalho de navegação), emite TODAS as chamadas de ferramenta juntas NA MESMA RESPOSTA usando "tempRef" (ex.: create_notebook com tempRef "nb_1", e logo na mesma lista create_page, add_flashcard/create_flashcard_deck, create_quiz e/ou navigate_to_view com notebookRef/targetRef "nb_1"). Evita separar criações em múltiplos turnos.',
            '- Para editar ou apagar itens existentes, chama update_notebook, edit_page, delete_notebook, delete_page, delete_quiz ou delete_flashcard_deck — a UI mostra automaticamente o cartão de confirmação.',
            '- Antes de chamar edit_page numa página existente cujo texto ainda não viste, chama read_page_content primeiro.',
            '- Após queued: true, NÃO voltes a chamar a mesma ferramenta; escreve uma confirmação breve e direta em português (1-2 frases) referindo os botões abaixo.',
            '',
            'INVENTÁRIO ATUAL DO ESPAÇO DE TRABALHO:',
            formatManifestSummary(workspaceManifest),
          ].join('\n');

          if (contextMode === 'general') {
            knowledgeBasis = 'general';
            systemInstruction = [
              'És o Assistente e Agente Integrado do Study Workspace.',
              'Modo ativo: Conhecimento Geral (com acesso completo às ferramentas do workspace).',
              'Responde em português claro, objetivo e bem formatado em Markdown. Sê conciso.',
              'Nunca inventes citações de cadernos ou documentos que não existam no inventário.',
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

            const hasStoredVectors = normalizedChunks.some((c) =>
              Boolean(c.embedding && c.embedding.length > 0)
            );
            const [queryEmbedding] = hasStoredVectors
              ? await embedTextsServer([message])
              : [null];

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
              'REGRAS DE PROVENIÊNCIA:',
              '1. Ao responder sobre o material selecionado, fundamenta em "EXCERTOS RECUPERADOS" e cita [Fonte N] quando aplicável.',
              '2. Se faltar evidência para responder a uma pergunta sobre as fontes, indica: "As fontes selecionadas não contêm evidência suficiente para responder a esta pergunta." e sugere o modo Geral ou outras fontes.',
              '3. Nunca inventes citações ou páginas fora dos excertos. Responde em português claro e conciso.',
              '',
              agentInstructions,
            ].join('\n');
          }

          sendEvent({
            type: 'meta',
            citations,
            knowledge_basis: knowledgeBasis,
            model: DEFAULT_TEXT_MODEL,
            remainingQuota: quota.remaining,
            quota: quotaStatus,
          });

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

          const result = await runGeminiToolCallingLoop<PlannedAgentAction>(ai, {
            contents: conversationContents,
            systemInstruction,
            functionDeclarations: AGENT_FUNCTION_DECLARATIONS,
            maxSteps: 5,
            thinkingLevel: ThinkingLevel.LOW,
            buildFallbackSummary: buildFallbackSummaryFromActions,
            onActions: (stepActions) => {
              sendEvent({
                type: 'actions',
                actions: stepActions,
              });
            },
            onTextDelta: (textDelta) => {
              sendEvent({
                type: 'delta',
                text: textDelta,
              });
            },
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
                        ? 'Em espera para confirmação do utilizador. Resume brevemente sem repetir a chamada.'
                        : 'Executada no workspace com botão de abertura. Resume brevemente sem repetir a chamada.',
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

          if (!result.text.trim() && result.actions.length === 0) {
            sendEvent({
              type: 'error',
              error:
                'O modelo de IA devolveu uma resposta vazia. Tenta reformular a mensagem ou iniciar uma nova conversa.',
            });
            controller.close();
            return;
          }

          sendEvent({ type: 'done', model: result.model });
          controller.close();
        } catch (err) {
          const formatted = formatGeminiError(err);
          sendEvent({ type: 'error', error: formatted.message });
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
