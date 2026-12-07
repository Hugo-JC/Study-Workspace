'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertTriangle,
  ArrowUp,
  BookOpen,
  Check,
  Copy,
  FileText,
  FolderOpen,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { MascotLogo } from '@/components/shared/MascotLogo';
import { Button } from '@/components/ui/button';
import { AgentActionList } from '@/features/assistant/AgentActionList';
import { executePlannedActions } from '@/features/assistant/agent-executor';
import { buildWorkspaceManifest } from '@/lib/ai/agent-tools';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type {
  AgentActionRecord,
  AICitation,
  AIDraftPayload,
  ContextMode,
  KnowledgeChunk,
} from '@/types/workspace';
import { OptionSelect } from '@/components/ui/option-select';

interface AssistantPanelProps {
  threadId?: string | null;
  initialPrompt?: string | null;
  onSelectThread?: (id: string) => void;
  compact?: boolean;
  onCloseDrawer?: () => void;
}

const MODE_LABELS: Record<ContextMode, string> = {
  general: 'Geral',
  page: 'Esta página',
  notebook: 'Caderno',
  selected_sources: 'Fontes',
};

export function AssistantPanel({
  threadId: externalThreadId,
  initialPrompt,
  onSelectThread,
  compact = false,
  onCloseDrawer,
}: AssistantPanelProps) {
  const data = useWorkspaceStore((s) => s.data);
  const createThread = useWorkspaceStore((s) => s.createThread);
  const updateThreadContext = useWorkspaceStore((s) => s.updateThreadContext);
  const appendMessage = useWorkspaceStore((s) => s.appendMessage);
  const updateMessage = useWorkspaceStore((s) => s.updateMessage);
  const createDeck = useWorkspaceStore((s) => s.createDeck);
  const addFlashcard = useWorkspaceStore((s) => s.addFlashcard);
  const createQuiz = useWorkspaceStore((s) => s.createQuiz);

  const activeContextMode = useUIStore((s) => s.activeContextMode);
  const activeNotebookId = useUIStore((s) => s.activeNotebookId);
  const activePageId = useUIStore((s) => s.activePageId);
  const selectedSourceIds = useUIStore((s) => s.selectedSourceIds);
  const selectedPageIds = useUIStore((s) => s.selectedPageIds);
  const setActiveContext = useUIStore((s) => s.setActiveContext);

  const [localThreadId, setLocalThreadId] = useState<string | null>(
    data.threads[0]?.id ?? null
  );
  const currentThreadId =
    externalThreadId !== undefined ? externalThreadId : localThreadId;

  const currentThread = useMemo(
    () => data.threads.find((t) => t.id === currentThreadId) ?? null,
    [data.threads, currentThreadId]
  );

  const effectiveMode: ContextMode =
    currentThread?.context_mode ?? activeContextMode;
  const effectiveNotebookId =
    currentThread?.context_refs.notebookId ?? activeNotebookId;
  const effectivePageId =
    currentThread?.context_refs.pageId ?? activePageId;
  const effectiveSourceIds =
    currentThread?.context_refs.sourceIds ?? selectedSourceIds;
  const effectivePageIds =
    currentThread?.context_refs.pageIds ?? selectedPageIds;

  const threadMessages = useMemo(
    () =>
      currentThread
        ? data.messages.filter((m) => m.thread_id === currentThread.id)
        : [],
    [data.messages, currentThread]
  );

  const router = useRouter();
  const pathname = usePathname();
  const [draftInput, setDraftInput] = useState<string | null>(null);
  const input = draftInput ?? (initialPrompt || '');
  const setInput = (value: string) => setDraftInput(value);
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingCitations, setStreamingCitations] = useState<AICitation[]>([]);
  const [streamingActions, setStreamingActions] = useState<AgentActionRecord[]>([]);
  const [streamingBasis, setStreamingBasis] = useState<'general' | 'sources'>('general');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draftBusy, setDraftBusy] = useState(false);
  const [serverHealth, setServerHealth] = useState<{
    geminiConfigured?: boolean;
    aiModel?: string;
    aiQuota?: {
      used: number;
      limit: number;
      remaining: number;
      exceeded: boolean;
      date: string;
    };
  } | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const refreshHealth = useCallback(() => {
    fetch('/api/health', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j) setServerHealth(j);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    refreshHealth();
    const onFocus = () => refreshHealth();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshHealth]);

  const aiQuota = serverHealth?.aiQuota;

  const scopedChunks = useMemo<KnowledgeChunk[]>(() => {
    if (effectiveMode === 'general') return [];

    if (effectiveMode === 'page') {
      const targetId = effectivePageId || data.lastVisitedPageId;
      if (!targetId) return [];
      return data.chunks.filter(
        (c) => c.origin_type === 'page' && c.origin_id === targetId
      );
    }

    if (effectiveMode === 'notebook') {
      const nbId = effectiveNotebookId || data.notebooks[0]?.id;
      if (!nbId) return [];
      const pageIdsInNb = new Set(
        data.pages.filter((p) => p.notebook_id === nbId).map((p) => p.id)
      );
      const sourceIdsInNb = new Set(
        data.sources
          .filter((s) => s.ai_enabled && s.notebook_ids.includes(nbId))
          .map((s) => s.id)
      );
      return data.chunks.filter(
        (c) =>
          (c.origin_type === 'page' && pageIdsInNb.has(c.origin_id)) ||
          (c.origin_type === 'source' && sourceIdsInNb.has(c.origin_id))
      );
    }

    const allowedSourceSet = new Set(
      data.sources
        .filter((s) => s.ai_enabled && effectiveSourceIds.includes(s.id))
        .map((s) => s.id)
    );
    const allowedPageSet = new Set(effectivePageIds);
    return data.chunks.filter(
      (c) =>
        (c.origin_type === 'source' && allowedSourceSet.has(c.origin_id)) ||
        (c.origin_type === 'page' && allowedPageSet.has(c.origin_id))
    );
  }, [
    effectiveMode,
    effectivePageId,
    effectiveNotebookId,
    effectiveSourceIds,
    effectivePageIds,
    data.chunks,
    data.pages,
    data.sources,
    data.notebooks,
    data.lastVisitedPageId,
  ]);

  const contextLabel = useMemo(() => {
    if (effectiveMode === 'general') return 'Conhecimento geral';
    if (effectiveMode === 'page') {
      const p = data.pages.find(
        (pg) => pg.id === (effectivePageId || data.lastVisitedPageId)
      );
      return p ? p.title : 'Seleciona uma página';
    }
    if (effectiveMode === 'notebook') {
      const nb = data.notebooks.find(
        (n) => n.id === (effectiveNotebookId || data.notebooks[0]?.id)
      );
      return nb ? nb.title : 'Seleciona um caderno';
    }
    const count = effectiveSourceIds.length + effectivePageIds.length;
    return count > 0 ? `${count} fonte(s) ativa(s)` : 'Nenhuma fonte selecionada';
  }, [
    effectiveMode,
    effectivePageId,
    effectiveNotebookId,
    effectiveSourceIds,
    effectivePageIds,
    data.pages,
    data.notebooks,
    data.lastVisitedPageId,
  ]);

  const starterSuggestions = useMemo(() => {
    if (effectiveMode === 'general') {
      return [
        'Cria um caderno de Biologia com uma página de resumo e um quiz de 4 perguntas',
        'Explica o método de estudo com repetição espaçada',
        'Cria um baralho de 5 flashcards sobre Fotossíntese',
      ];
    }
    return [
      'Resume os pontos principais deste contexto',
      'Cria um quiz de 5 perguntas sobre estas notas',
      'Cria uma nova página de revisão neste caderno com os conceitos-chave',
    ];
  }, [effectiveMode]);

  const switchMode = (mode: ContextMode) => {
    const refs = {
      pageId: effectivePageId || data.lastVisitedPageId || undefined,
      notebookId: effectiveNotebookId || data.notebooks[0]?.id,
      sourceIds: effectiveSourceIds,
      pageIds: effectivePageIds,
    };
    setActiveContext({
      mode,
      notebookId: refs.notebookId ?? null,
      pageId: refs.pageId ?? null,
    });
    if (currentThread) {
      updateThreadContext(currentThread.id, mode, refs);
    }
  };

  const ensureActiveThread = (firstPrompt?: string) => {
    if (currentThread) return currentThread;
    const created = createThread({
      title: firstPrompt
        ? firstPrompt.slice(0, 48)
        : 'Nova conversa de estudo',
      contextMode: effectiveMode,
      contextRefs: {
        pageId: effectivePageId || data.lastVisitedPageId || undefined,
        notebookId: effectiveNotebookId || data.notebooks[0]?.id,
        sourceIds: effectiveSourceIds,
        pageIds: effectivePageIds,
      },
    });
    setLocalThreadId(created.id);
    onSelectThread?.(created.id);
    return created;
  };

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || streaming) return;

    setErrorMsg(null);
    const thread = ensureActiveThread(trimmed);

    appendMessage({
      thread_id: thread.id,
      role: 'user',
      content: trimmed,
      citations: [],
    });

    setInput('');
    setStreaming(true);
    setStreamingText('');
    setStreamingCitations([]);
    setStreamingActions([]);

    try {
      const history = threadMessages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const manifest = buildWorkspaceManifest(data, {
        currentRoute: pathname,
        activeNotebookId: effectiveNotebookId,
        activePageId: effectivePageId,
      });

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          contextMode: effectiveMode,
          history,
          contextChunks: scopedChunks.map((c) => ({
            id: c.id,
            origin_type: c.origin_type,
            origin_id: c.origin_id,
            title: c.title,
            chunk_index: c.chunk_index,
            content: c.content,
            embedding: c.embedding,
            metadata: c.metadata,
          })),
          workspaceManifest: manifest,
        }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        if (errBody.quota) {
          setServerHealth((prev) => ({ ...prev, aiQuota: errBody.quota }));
        }
        throw new Error(
          errBody.error || `Erro ao comunicar com o assistente (${res.status}).`
        );
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('Stream de resposta indisponível.');

      const decoder = new TextDecoder();
      let buffer = '';
      let accText = '';
      let accCitations: AICitation[] = [];
      let accActions: AgentActionRecord[] = [];
      let basis: 'general' | 'sources' =
        effectiveMode === 'general' ? 'general' : 'sources';
      let modelUsed = serverHealth?.aiModel || 'gemini-4-hydrogen';

      const processEventBlock = (ev: string) => {
        const dataLines = ev
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l.startsWith('data:'))
          .map((l) => l.slice(5).trim());
        if (dataLines.length === 0) return;
        const rawJson = dataLines.join('\n');
        let payload: Record<string, unknown>;
        try {
          payload = JSON.parse(rawJson) as Record<string, unknown>;
        } catch {
          return;
        }
        if (payload.type === 'meta') {
          accCitations = (payload.citations as AICitation[]) || [];
          basis = (payload.knowledge_basis as 'general' | 'sources') || basis;
          modelUsed = (payload.model as string) || modelUsed;
          if (payload.quota && typeof payload.quota === 'object') {
            setServerHealth((prev) => ({
              ...prev,
              aiQuota: payload.quota as NonNullable<typeof prev>['aiQuota'],
            }));
          }
          setStreamingCitations(accCitations);
          setStreamingBasis(basis);
        } else if (payload.type === 'actions' && Array.isArray(payload.actions)) {
          const executed = executePlannedActions(payload.actions, {
            activeNotebookId: effectiveNotebookId,
            activePageId: effectivePageId,
            onNavigate: (href) => router.push(href),
          });
          accActions = [...accActions, ...executed];
          setStreamingActions(accActions);
        } else if (payload.type === 'delta') {
          accText += (payload.text as string) || '';
          setStreamingText(accText);
        } else if (payload.type === 'done') {
          if (typeof payload.model === 'string' && payload.model) {
            modelUsed = payload.model;
          }
        } else if (payload.type === 'error') {
          throw new Error((payload.error as string) || 'Erro durante geração.');
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          buffer += decoder.decode();
          if (buffer.trim()) {
            processEventBlock(buffer);
            buffer = '';
          }
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() || '';

        for (const ev of events) {
          processEventBlock(ev);
        }
      }

      if (!accText.trim() && accActions.length === 0) {
        setErrorMsg(
          'Não foi possível obter resposta do assistente. Verifica a configuração de IA e tenta novamente.'
        );
        return;
      }

      appendMessage({
        thread_id: thread.id,
        role: 'assistant',
        content: accText.trim() || 'Ações concluídas no workspace.',
        citations: accCitations,
        actions: accActions.length > 0 ? accActions : undefined,
        knowledge_basis: basis,
        model: modelUsed,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Falha ao obter resposta.';
      setErrorMsg(msg);
    } finally {
      setStreaming(false);
      setStreamingText('');
      setStreamingCitations([]);
      setStreamingActions([]);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    }
  };

  const handleGenerateDraft = async (kind: 'flashcards' | 'quiz') => {
    if (draftBusy || streaming) return;
    const textPool = scopedChunks.map((c) => c.content).join('\n\n');
    if (textPool.trim().length < 30) {
      setErrorMsg(
        'Seleciona um contexto com notas ou fontes (Esta página, Caderno ou Fontes) antes de gerar rascunhos.'
      );
      return;
    }

    setErrorMsg(null);
    setDraftBusy(true);
    const thread = ensureActiveThread(
      kind === 'flashcards'
        ? `Rascunho de flashcards: ${contextLabel}`
        : `Rascunho de quiz: ${contextLabel}`
    );

    try {
      const res = await fetch('/api/study/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          title: contextLabel,
          sourceText: textPool.slice(0, 20000),
          count: 4,
        }),
      });
      const json = await res.json();
      if (json.quota) {
        setServerHealth((prev) => ({ ...prev, aiQuota: json.quota }));
      }
      if (!res.ok) throw new Error(json.error || 'Erro ao gerar rascunho.');

      const draft: AIDraftPayload =
        kind === 'flashcards'
          ? {
              kind: 'flashcards',
              title: `Flashcards: ${contextLabel}`,
              flashcards: json.flashcards || [],
              saved: false,
            }
          : {
              kind: 'quiz',
              title: `Quiz: ${contextLabel}`,
              quizQuestions: json.questions || [],
              saved: false,
            };

      appendMessage({
        thread_id: thread.id,
        role: 'assistant',
        content:
          kind === 'flashcards'
            ? 'Preparei um rascunho de flashcards com base no contexto selecionado. Revê os cartões abaixo e confirma antes de guardar na Sala de Estudo.'
            : 'Preparei um rascunho de quiz com base no contexto selecionado. Revê as perguntas abaixo e confirma antes de guardar.',
        citations: [],
        knowledge_basis: 'sources',
        draft,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao gerar rascunho.'
      );
    } finally {
      setDraftBusy(false);
    }
  };

  const handleSaveDraft = (messageId: string, draft: AIDraftPayload) => {
    if (draft.saved) return;
    if (draft.kind === 'flashcards' && draft.flashcards?.length) {
      const deck = createDeck({
        title: draft.title,
        description: 'Gerado a partir do Assistente Contextual',
        notebookId: effectiveNotebookId || null,
      });
      draft.flashcards.forEach((fc) => {
        addFlashcard({
          deckId: deck.id,
          front: fc.front,
          back: fc.back,
          sourcePageId: effectivePageId || null,
        });
      });
      updateMessage(messageId, { draft: { ...draft, saved: true } });
    } else if (draft.kind === 'quiz' && draft.quizQuestions?.length) {
      createQuiz({
        title: draft.title,
        notebookId: effectiveNotebookId || null,
        questions: draft.quizQuestions,
      });
      updateMessage(messageId, { draft: { ...draft, saved: true } });
    }
  };

  const handleRetryLast = () => {
    const lastUser = [...threadMessages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      void sendPrompt(lastUser.content);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard blocked
    }
  };

  const innerContainerClass = compact
    ? 'px-5'
    : 'mx-auto w-full max-w-3xl px-4 sm:px-8';

  return (
    <div className="flex h-full flex-col bg-transparent">
      {/* Minimal Header + Inline Context Bar */}
      <div className="shrink-0 border-b border-border/60 py-3">
        <div className={`${innerContainerClass} flex flex-col gap-3`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Sparkles
                className="h-4 w-4 shrink-0 text-accent-teal"
                aria-hidden="true"
              />
              <h2 className="truncate font-heading text-sm font-semibold text-foreground">
                {compact ? 'Assistente Contextual' : currentThread?.title || 'Assistente'}
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  const created = createThread({
                    title: 'Nova conversa',
                    contextMode: effectiveMode,
                    contextRefs: {
                      notebookId: effectiveNotebookId || undefined,
                      pageId: effectivePageId || undefined,
                      sourceIds: effectiveSourceIds,
                      pageIds: effectivePageIds,
                    },
                  });
                  setLocalThreadId(created.id);
                  onSelectThread?.(created.id);
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nova</span>
              </Button>

              {onCloseDrawer && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={onCloseDrawer}
                  aria-label="Fechar painel do assistente"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          {/* Streamlined Context Mode Bar (scrollable cleanly on narrow phones) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {(
                ['general', 'page', 'notebook', 'selected_sources'] as ContextMode[]
              ).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => switchMode(mode)}
                  className={`min-h-[34px] shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    effectiveMode === mode
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted-foreground hover:bg-surface-hover hover:text-foreground'
                  }`}
                >
                  {MODE_LABELS[mode]}
                </button>
              ))}
            </div>

            {effectiveMode !== 'general' && (
              <button
                type="button"
                onClick={() => setPickerOpen(!pickerOpen)}
                className="inline-flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
              >
                <SlidersHorizontal className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-[160px]">{contextLabel}</span>
                <span className="shrink-0 tabular-nums opacity-70">
                  · {scopedChunks.length}
                </span>
              </button>
            )}
          </div>

          {pickerOpen && effectiveMode !== 'general' && (
            <div className="rounded-xl bg-surface-elevated p-3.5 space-y-2.5 text-xs">
              {effectiveMode === 'notebook' && (
                <div>
                  <label className="mb-1.5 block font-medium text-muted-foreground">
                    Caderno para consultar
                  </label>
                  <OptionSelect
                    value={effectiveNotebookId || ''}
                    onChange={(e) => {
                      const nbId = e.target.value;
                      setActiveContext({ mode: 'notebook', notebookId: nbId });
                      if (currentThread) {
                        updateThreadContext(currentThread.id, 'notebook', {
                          notebookId: nbId,
                        });
                      }
                    }}
                    className="h-9 w-full rounded-xl border border-input bg-surface px-3 text-sm text-foreground focus:outline-none"
                  >
                    {data.notebooks.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title}
                      </option>
                    ))}
                  </OptionSelect>
                </div>
              )}

              {effectiveMode === 'page' && (
                <div>
                  <label className="mb-1.5 block font-medium text-muted-foreground">
                    Página para consultar
                  </label>
                  <OptionSelect
                    value={effectivePageId || data.lastVisitedPageId || ''}
                    onChange={(e) => {
                      const pgId = e.target.value;
                      setActiveContext({ mode: 'page', pageId: pgId });
                      if (currentThread) {
                        updateThreadContext(currentThread.id, 'page', {
                          pageId: pgId,
                        });
                      }
                    }}
                    className="h-9 w-full rounded-xl border border-input bg-surface px-3 text-sm text-foreground focus:outline-none"
                  >
                    {data.pages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </OptionSelect>
                </div>
              )}

              {effectiveMode === 'selected_sources' && (
                <div className="max-h-40 space-y-1 overflow-y-auto">
                  <p className="pb-1 font-medium text-muted-foreground">
                    Fontes e páginas autorizadas:
                  </p>
                  {data.sources.map((src) => {
                    const checked = effectiveSourceIds.includes(src.id);
                    return (
                      <label
                        key={src.id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-hover"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const nextIds = checked
                              ? effectiveSourceIds.filter((id) => id !== src.id)
                              : [...effectiveSourceIds, src.id];
                            setActiveContext({ sourceIds: nextIds });
                            if (currentThread) {
                              updateThreadContext(
                                currentThread.id,
                                'selected_sources',
                                {
                                  sourceIds: nextIds,
                                  pageIds: effectivePageIds,
                                }
                              );
                            }
                          }}
                        />
                        <span className="truncate text-foreground">{src.title}</span>
                      </label>
                    );
                  })}
                  {data.pages.map((pg) => {
                    const checked = effectivePageIds.includes(pg.id);
                    return (
                      <label
                        key={pg.id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-hover"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const nextIds = checked
                              ? effectivePageIds.filter((id) => id !== pg.id)
                              : [...effectivePageIds, pg.id];
                            setActiveContext({ pageIds: nextIds });
                            if (currentThread) {
                              updateThreadContext(
                                currentThread.id,
                                'selected_sources',
                                {
                                  sourceIds: effectiveSourceIds,
                                  pageIds: nextIds,
                                }
                              );
                            }
                          }}
                        />
                        <span className="truncate text-foreground">
                          Página: {pg.title}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Flush, Airy Message Stream (Zero outer boxes around assistant replies) */}
      <div className="flex-1 overflow-y-auto py-6">
        <div className={`${innerContainerClass} space-y-6`}>
          {threadMessages.length === 0 && !streaming ? (
            <div className="py-8 space-y-6">
              <div className="flex items-start gap-3.5">
                <MascotLogo size={44} mood="study" className="shrink-0" />
                <div className="space-y-1">
                  <p className="font-heading text-base font-semibold text-foreground">
                    {effectiveMode === 'general'
                      ? 'Conversa aberta de estudo com o Lumi'
                      : `Foco em ${contextLabel}`}
                  </p>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {effectiveMode === 'general'
                      ? 'Explica conceitos, cria cadernos ou quizzes e esclarece dúvidas diretamente.'
                      : 'Respostas fundamentadas exclusivamente nos cadernos e fontes selecionadas.'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Sugestões para começar
                </p>
                <div className="flex flex-col gap-2">
                  {starterSuggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void sendPrompt(s)}
                      className="w-full rounded-xl bg-surface-elevated/70 px-4 py-3 text-left text-sm text-foreground transition-colors hover:bg-surface-hover"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              {threadMessages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl bg-surface-elevated px-4 py-3 text-sm leading-relaxed text-foreground">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="space-y-2.5">
                    {msg.knowledge_basis && (
                      <div className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
                        <span>
                          {msg.knowledge_basis === 'sources'
                            ? 'Das tuas fontes'
                            : 'Conhecimento geral'}
                        </span>
                        {msg.model && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{msg.model}</span>
                          </>
                        )}
                      </div>
                    )}

                    <div className="prose prose-sm dark:prose-invert max-w-none leading-relaxed text-foreground">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {msg.content}
                      </ReactMarkdown>
                    </div>

                    {/* Executed or Pending Workspace Agent Actions */}
                    {msg.actions && msg.actions.length > 0 && (
                      <AgentActionList messageId={msg.id} actions={msg.actions} />
                    )}

                    {/* Draft Flashcards / Quiz Confirmation */}
                    {msg.draft && (
                      <div className="mt-3 rounded-2xl bg-surface-elevated p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-heading text-sm font-semibold text-foreground">
                            {msg.draft.title}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {msg.draft.saved ? 'Guardado' : 'Rascunho'}
                          </span>
                        </div>

                        {msg.draft.flashcards && (
                          <ul className="space-y-2 text-xs">
                            {msg.draft.flashcards.map((fc, idx) => (
                              <li
                                key={idx}
                                className="rounded-xl bg-surface p-3"
                              >
                                <p className="font-medium text-foreground">
                                  {fc.front}
                                </p>
                                <p className="mt-1 text-muted-foreground">
                                  {fc.back}
                                </p>
                              </li>
                            ))}
                          </ul>
                        )}

                        {msg.draft.quizQuestions && (
                          <ul className="space-y-2 text-xs">
                            {msg.draft.quizQuestions.map((qq, idx) => (
                              <li
                                key={idx}
                                className="rounded-xl bg-surface p-3"
                              >
                                <p className="font-medium text-foreground">
                                  {idx + 1}. {qq.prompt}
                                </p>
                                <p className="mt-1 text-muted-foreground">
                                  Resposta: {qq.answer_key}
                                </p>
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="flex justify-end">
                          <Button
                            type="button"
                            size="sm"
                            variant={msg.draft.saved ? 'outline' : 'default'}
                            disabled={Boolean(msg.draft.saved)}
                            onClick={() => handleSaveDraft(msg.id, msg.draft!)}
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {msg.draft.saved
                                ? 'Guardado na Sala de Estudo'
                                : 'Confirmar e guardar'}
                            </span>
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Citations */}
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="pt-2 space-y-2">
                        <p className="text-[11px] font-medium text-muted-foreground">
                          Referências consultadas
                        </p>
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          {msg.citations.map((cit, idx) => (
                            <Link
                              key={`${cit.id}-${idx}`}
                              href={
                                cit.origin_type === 'page'
                                  ? `/pages/${cit.origin_id}`
                                  : `/library/${cit.origin_id}`
                              }
                              className="flex items-start gap-2.5 rounded-xl bg-surface-elevated/70 p-2.5 text-xs transition-colors hover:bg-surface-hover"
                            >
                              {cit.origin_type === 'page' ? (
                                <FileText
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-teal"
                                  aria-hidden="true"
                                />
                              ) : (
                                <FolderOpen
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning"
                                  aria-hidden="true"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-medium text-foreground">
                                  {idx + 1}. {cit.title}
                                  {cit.pageNumber ? ` · p. ${cit.pageNumber}` : ''}
                                </p>
                                <p className="line-clamp-1 text-[11px] text-muted-foreground">
                                  {cit.snippet}
                                </p>
                              </div>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Subtle Feedback Row */}
                    <div className="flex items-center gap-1 pt-0.5 text-muted-foreground">
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.content)}
                        aria-label="Copiar resposta"
                        className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg p-1.5 transition-colors hover:bg-surface-hover hover:text-foreground"
                      >
                        {copiedId === msg.id ? (
                          <Check className="h-3.5 w-3.5 text-success" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleRetryLast}
                        aria-label="Tentar novamente"
                        className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg p-1.5 transition-colors hover:bg-surface-hover hover:text-foreground"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateMessage(msg.id, {
                            feedback: msg.feedback === 'up' ? null : 'up',
                          })
                        }
                        aria-label="Avaliar positivamente"
                        className={`flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg p-1.5 transition-colors hover:bg-surface-hover ${
                          msg.feedback === 'up'
                            ? 'text-success'
                            : 'hover:text-foreground'
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateMessage(msg.id, {
                            feedback: msg.feedback === 'down' ? null : 'down',
                          })
                        }
                        aria-label="Avaliar negativamente"
                        className={`flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg p-1.5 transition-colors hover:bg-surface-hover ${
                          msg.feedback === 'down'
                            ? 'text-danger'
                            : 'hover:text-foreground'
                        }`}
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              )}

              {streaming && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-teal" />
                    <span>
                      {streamingBasis === 'sources'
                        ? 'A consultar fontes e preparar ações...'
                        : 'A pensar e executar ações...'}
                    </span>
                  </div>
                  {streamingText ? (
                    <div className="prose prose-sm dark:prose-invert max-w-none leading-relaxed text-foreground">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {streamingText}
                      </ReactMarkdown>
                    </div>
                  ) : null}
                  {streamingActions.length > 0 && (
                    <AgentActionList
                      messageId="streaming"
                      actions={streamingActions}
                    />
                  )}
                  {streamingCitations.length > 0 && (
                    <p className="text-[11px] text-muted-foreground">
                      {streamingCitations.length} excerto(s) recuperado(s)
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          {serverHealth && !serverHealth.geminiConfigured && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl bg-warning-surface px-4 py-3 text-xs text-warning"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-medium">
                  Chave GEMINI_API_KEY não configurada no servidor.
                </p>
                <p className="opacity-90">
                  Configura a Secret <code className="font-mono">GEMINI_API_KEY</code> em Settings &gt; Secrets para ativar o assistente.{' '}
                  <Link href="/settings" className="underline">
                    Ver estado nas Definições
                  </Link>
                </p>
              </div>
            </div>
          )}

          {aiQuota?.exceeded && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-danger/10 px-4 py-3 text-xs text-danger"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-medium">
                  Limite diário de pedidos de IA atingido ({aiQuota.used}/{aiQuota.limit}).
                </p>
                <p className="opacity-90">
                  O limite renova diariamente (UTC). Podes continuar a usar cadernos, biblioteca e flashcards normalmente.{' '}
                  <Link href="/settings" className="underline">
                    Ver barra de limite nas Definições
                  </Link>
                </p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-danger/10 px-4 py-3 text-xs text-danger"
            >
              {errorMsg}
            </div>
          )}
          <div ref={endRef} />
        </div>
      </div>

      {/* Floating Flush Composer */}
      <div className="shrink-0 pb-4 pt-2">
        <div className={`${innerContainerClass} space-y-2.5`}>
          {effectiveMode !== 'general' && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={draftBusy || streaming}
                onClick={() => void handleGenerateDraft('flashcards')}
              >
                <Layers className="h-3.5 w-3.5 text-accent-teal" aria-hidden="true" />
                <span>Rascunho Flashcards</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={draftBusy || streaming}
                onClick={() => void handleGenerateDraft('quiz')}
              >
                <BookOpen className="h-3.5 w-3.5 text-accent-teal" aria-hidden="true" />
                <span>Rascunho Quiz</span>
              </Button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendPrompt(input);
            }}
            className="flex items-end gap-2 rounded-2xl bg-surface-elevated p-2 transition-shadow focus-within:ring-2 focus-within:ring-ring"
          >
            <textarea
              rows={compact ? 1 : 2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendPrompt(input);
                }
              }}
              placeholder={
                effectiveMode === 'general'
                  ? 'Pede ao Gemini para criar cadernos, quizzes ou responder...'
                  : 'Pede ao Gemini sobre este contexto ou cria páginas e quizzes...'
              }
              aria-label="Mensagem para o assistente de IA"
              className="max-h-36 min-h-[42px] flex-1 resize-none bg-transparent px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <Button
              type="submit"
              size="icon"
              disabled={!input.trim() || streaming}
              aria-label="Enviar mensagem"
            >
              {streaming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowUp className="h-4 w-4" />
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
