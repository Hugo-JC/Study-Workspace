'use client';

import { normalizeAgentToolName } from '@/features/assistant/action-definitions';
import type { PlannedAgentAction } from '@/lib/ai/agent-tools';
import { markdownToTipTapJson } from '@/lib/documents/markdown-to-tiptap';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type {
  AgentActionNavigation,
  AgentActionRecord,
  QuizQuestionType,
  TipTapNode,
} from '@/types/workspace';

interface CreatedEntityRef {
  type: 'notebook' | 'folder' | 'page' | 'deck' | 'quiz' | 'flashcard';
  id: string;
  title: string;
}

function buildNavForDestination(
  destination: string,
  targetRef: string | undefined,
  customLabel: string | undefined,
  refMap: Map<string, CreatedEntityRef>
): AgentActionNavigation {
  const state = useWorkspaceStore.getState().data;
  const resolvedRef = targetRef ? refMap.get(targetRef) || refMap.get(targetRef.toLowerCase()) : undefined;

  switch (destination) {
    case 'home':
      return {
        href: '/home',
        label: customLabel || 'Ir para o Início',
        entityType: 'home',
      };
    case 'notebooks':
      return {
        href: '/notebooks',
        label: customLabel || 'Ver cadernos',
        entityType: 'notebooks',
      };
    case 'study':
      return {
        href: '/study',
        label: customLabel || 'Abrir Sala de Estudo',
        entityType: 'study',
      };
    case 'library':
      return {
        href: '/library',
        label: customLabel || 'Abrir Biblioteca',
        entityType: 'library',
      };
    case 'progress':
      return {
        href: '/progress',
        label: customLabel || 'Ver Progresso',
        entityType: 'progress',
      };
    case 'settings':
      return {
        href: '/settings',
        label: customLabel || 'Abrir Definições',
        entityType: 'settings',
      };
    case 'notebook': {
      const nb =
        (resolvedRef?.type === 'notebook'
          ? state.notebooks.find((n) => n.id === resolvedRef.id)
          : undefined) ||
        state.notebooks.find(
          (n) =>
            n.id === targetRef ||
            (targetRef && n.title.toLowerCase() === targetRef.toLowerCase())
        ) ||
        state.notebooks[0];
      if (nb) {
        return {
          href: `/notebooks/${nb.id}`,
          label: customLabel || `Abrir ${nb.title}`,
          entityType: 'notebook',
        };
      }
      return {
        href: '/notebooks',
        label: customLabel || 'Ver cadernos',
        entityType: 'notebooks',
      };
    }
    case 'page': {
      const pg =
        (resolvedRef?.type === 'page'
          ? state.pages.find((p) => p.id === resolvedRef.id)
          : undefined) ||
        state.pages.find(
          (p) =>
            p.id === targetRef ||
            (targetRef && p.title.toLowerCase() === targetRef.toLowerCase())
        ) ||
        state.pages[0];
      if (pg) {
        return {
          href: `/pages/${pg.id}`,
          label: customLabel || `Abrir ${pg.title}`,
          entityType: 'page',
        };
      }
      return {
        href: '/notebooks',
        label: customLabel || 'Ver cadernos',
        entityType: 'notebooks',
      };
    }
    case 'flashcard_deck': {
      const deck =
        (resolvedRef?.type === 'deck'
          ? state.decks.find((d) => d.id === resolvedRef.id)
          : undefined) ||
        state.decks.find(
          (d) =>
            d.id === targetRef ||
            (targetRef && d.title.toLowerCase() === targetRef.toLowerCase())
        ) ||
        state.decks[0];
      if (deck) {
        return {
          href: `/study/flashcards/${deck.id}`,
          label: customLabel || 'Treinar flashcards',
          entityType: 'deck',
        };
      }
      return {
        href: '/study',
        label: customLabel || 'Abrir Sala de Estudo',
        entityType: 'study',
      };
    }
    case 'quiz': {
      const quiz =
        (resolvedRef?.type === 'quiz'
          ? state.quizzes.find((q) => q.id === resolvedRef.id)
          : undefined) ||
        state.quizzes.find(
          (q) =>
            q.id === targetRef ||
            (targetRef && q.title.toLowerCase() === targetRef.toLowerCase())
        ) ||
        state.quizzes[0];
      if (quiz) {
        return {
          href: `/study/quizzes/${quiz.id}`,
          label: customLabel || 'Iniciar quiz',
          entityType: 'quiz',
        };
      }
      return {
        href: '/study',
        label: customLabel || 'Abrir Sala de Estudo',
        entityType: 'study',
      };
    }
    default:
      return {
        href: '/home',
        label: customLabel || 'Ir para o Início',
        entityType: 'home',
      };
  }
}

export function executeAssistantToolOutputs(
  planned: PlannedAgentAction[],
  opts?: {
    activeNotebookId?: string | null;
    activePageId?: string | null;
    onNavigate?: (href: string) => void;
  }
): AgentActionRecord[] {
  const refMap = new Map<string, CreatedEntityRef>();
  const results: AgentActionRecord[] = [];

  let lastCreatedNotebookId: string | null = null;
  let lastCreatedPageId: string | null = null;
  let lastCreatedDeckId: string | null = null;

  const resolveNotebookId = (ref?: string | null): string | null => {
    const state = useWorkspaceStore.getState().data;
    if (ref) {
      const fromRef = refMap.get(ref) || refMap.get(ref.toLowerCase());
      if (fromRef?.type === 'notebook') return fromRef.id;

      const exact = state.notebooks.find((n) => n.id === ref);
      if (exact) return exact.id;

      const byTitle = state.notebooks.find(
        (n) => n.title.toLowerCase() === ref.trim().toLowerCase()
      );
      if (byTitle) return byTitle.id;
    }
    return lastCreatedNotebookId ?? opts?.activeNotebookId ?? state.notebooks[0]?.id ?? null;
  };

  const resolveFolderId = (ref?: string | null): string | null => {
    if (!ref) return null;
    const fromRef = refMap.get(ref) || refMap.get(ref.toLowerCase());
    if (fromRef?.type === 'folder') return fromRef.id;
    const state = useWorkspaceStore.getState().data;
    const exact = state.folders.find(
      (f) => f.id === ref || f.name.toLowerCase() === ref.trim().toLowerCase()
    );
    return exact?.id ?? null;
  };

  const resolvePageId = (ref?: string | null): string | null => {
    const state = useWorkspaceStore.getState().data;
    if (ref) {
      const fromRef = refMap.get(ref) || refMap.get(ref.toLowerCase());
      if (fromRef?.type === 'page') return fromRef.id;
      const exact = state.pages.find(
        (p) => p.id === ref || p.title.toLowerCase() === ref.trim().toLowerCase()
      );
      if (exact) return exact.id;
    }
    return lastCreatedPageId ?? opts?.activePageId ?? null;
  };

  const resolveDeckId = (ref?: string | null): string | null => {
    const state = useWorkspaceStore.getState().data;
    if (ref) {
      const fromRef = refMap.get(ref) || refMap.get(ref.toLowerCase());
      if (fromRef?.type === 'deck') return fromRef.id;
      const exact = state.decks.find(
        (d) => d.id === ref || d.title.toLowerCase() === ref.trim().toLowerCase()
      );
      if (exact) return exact.id;
    }
    return lastCreatedDeckId ?? null;
  };

  for (const rawItem of planned) {
    const store = useWorkspaceStore.getState();
    const normalizedTool = normalizeAgentToolName(rawItem.tool) ?? rawItem.tool;
    const item =
      normalizedTool === rawItem.tool
        ? rawItem
        : { ...rawItem, tool: normalizedTool };

    if (item.tool === 'create_notebook') {
      const title = String(item.args.title || 'Novo caderno');
      const description = String(item.args.description || '');
      const color = String(item.args.color || '#0F766E');
      const nb = store.createNotebook({ title, description, color });
      lastCreatedNotebookId = nb.id;
      const created: CreatedEntityRef = {
        type: 'notebook',
        id: nb.id,
        title: nb.title,
      };
      if (item.tempRef) refMap.set(item.tempRef, created);
      refMap.set(nb.title.toLowerCase(), created);

      results.push({
        id: item.id,
        tool: item.tool,
        riskLevel: 'create',
        status: 'executed',
        title: `Caderno "${nb.title}"`,
        summary: description || 'Caderno criado no espaço de trabalho',
        args: item.args,
        tempRef: item.tempRef,
        createdEntityId: nb.id,
        navigation: {
          href: `/notebooks/${nb.id}`,
          label: 'Abrir caderno',
          entityType: 'notebook',
        },
      });
      continue;
    }

    if (item.tool === 'create_folder') {
      const notebookId = resolveNotebookId(
        typeof item.args.notebookRef === 'string' ? item.args.notebookRef : null
      );
      if (!notebookId) {
        results.push({
          id: item.id,
          tool: item.tool,
          riskLevel: 'create',
          status: 'failed',
          title: item.title,
          summary: 'Não foi possível localizar o caderno de destino.',
          args: item.args,
          error: 'Caderno de destino não encontrado.',
        });
        continue;
      }
      const name = String(item.args.name || 'Nova pasta');
      const folder = store.createFolder({ notebookId, name });
      const created: CreatedEntityRef = {
        type: 'folder',
        id: folder.id,
        title: folder.name,
      };
      if (item.tempRef) refMap.set(item.tempRef, created);
      refMap.set(folder.name.toLowerCase(), created);

      results.push({
        id: item.id,
        tool: item.tool,
        riskLevel: 'create',
        status: 'executed',
        title: `Pasta "${folder.name}"`,
        summary: 'Pasta adicionada ao caderno',
        args: item.args,
        tempRef: item.tempRef,
        createdEntityId: folder.id,
        navigation: {
          href: `/notebooks/${notebookId}`,
          label: 'Abrir caderno',
          entityType: 'notebook',
        },
      });
      continue;
    }

    if (item.tool === 'create_page') {
      const notebookId = resolveNotebookId(
        typeof item.args.notebookRef === 'string' ? item.args.notebookRef : null
      );
      if (!notebookId) {
        results.push({
          id: item.id,
          tool: item.tool,
          riskLevel: 'create',
          status: 'failed',
          title: item.title,
          summary: 'Cria primeiro um caderno para guardar esta página.',
          args: item.args,
          error: 'Nenhum caderno encontrado.',
        });
        continue;
      }

      const folderId = resolveFolderId(
        typeof item.args.folderRef === 'string' ? item.args.folderRef : null
      );
      const title = String(item.args.title || 'Nova página');
      const markdown = String(item.args.contentMarkdown || '');
      const tags = Array.isArray(item.args.tags)
        ? item.args.tags.map(String)
        : [];
      const initialJson = markdownToTipTapJson(markdown, title);
      const page = store.createPage({
        notebookId,
        folderId,
        title,
        initialJson,
        tags,
      });
      lastCreatedPageId = page.id;
      const created: CreatedEntityRef = {
        type: 'page',
        id: page.id,
        title: page.title,
      };
      if (item.tempRef) refMap.set(item.tempRef, created);
      refMap.set(page.title.toLowerCase(), created);

      results.push({
        id: item.id,
        tool: item.tool,
        riskLevel: 'create',
        status: 'executed',
        title: `Página "${page.title}"`,
        summary: 'Notas criadas e indexadas para consulta',
        args: item.args,
        tempRef: item.tempRef,
        createdEntityId: page.id,
        navigation: {
          href: `/pages/${page.id}`,
          label: 'Abrir página',
          entityType: 'page',
        },
      });
      continue;
    }

    if (item.tool === 'add_flashcard') {
      const front = String(item.args.front || '').trim();
      const back = String(item.args.back || '').trim();
      if (!front || !back) {
        results.push({
          id: item.id,
          tool: item.tool,
          riskLevel: 'create',
          status: 'failed',
          title: item.title,
          summary: 'Frente e verso do flashcard são obrigatórios.',
          args: item.args,
          error: 'Conteúdo do flashcard em falta.',
        });
        continue;
      }

      const notebookId =
        typeof item.args.notebookRef === 'string'
          ? resolveNotebookId(item.args.notebookRef)
          : lastCreatedNotebookId ?? opts?.activeNotebookId ?? null;

      const sourcePageId = resolvePageId(
        typeof item.args.sourcePageRef === 'string' ? item.args.sourcePageRef : null
      );

      const requestedDeckRef =
        typeof item.args.deckRef === 'string' ? item.args.deckRef : null;
      const requestedDeckTitle =
        typeof item.args.deckTitle === 'string' ? item.args.deckTitle.trim() : '';

      let targetDeckId = resolveDeckId(requestedDeckRef || requestedDeckTitle || null);

      if (!targetDeckId && notebookId) {
        const notebookDeck = useWorkspaceStore
          .getState()
          .data.decks.find((d) => d.notebook_id === notebookId);
        if (notebookDeck) {
          targetDeckId = notebookDeck.id;
        }
      }

      if (!targetDeckId) {
        const nb = notebookId
          ? useWorkspaceStore.getState().data.notebooks.find((n) => n.id === notebookId)
          : null;
        const deckTitle =
          requestedDeckTitle ||
          (nb ? `Flashcards: ${nb.title}` : 'Flashcards de Estudo');
        const createdDeck = useWorkspaceStore.getState().createDeck({
          title: deckTitle,
          description: 'Criado automaticamente pelo Assistente Gemini',
          notebookId,
        });
        targetDeckId = createdDeck.id;
        lastCreatedDeckId = createdDeck.id;
        const deckRefEntry: CreatedEntityRef = {
          type: 'deck',
          id: createdDeck.id,
          title: createdDeck.title,
        };
        refMap.set(createdDeck.title.toLowerCase(), deckRefEntry);
      } else {
        lastCreatedDeckId = targetDeckId;
      }

      const card = useWorkspaceStore.getState().addFlashcard({
        deckId: targetDeckId,
        front,
        back,
        sourcePageId,
      });

      const created: CreatedEntityRef = {
        type: 'flashcard',
        id: card.id,
        title: card.front,
      };
      if (item.tempRef) refMap.set(item.tempRef, created);

      results.push({
        id: item.id,
        tool: item.tool,
        riskLevel: 'create',
        status: 'executed',
        title: item.title,
        summary: 'Flashcard adicionado e agendado no FSRS',
        args: item.args,
        tempRef: item.tempRef,
        createdEntityId: card.id,
        navigation: {
          href: `/study/flashcards/${targetDeckId}`,
          label: 'Treinar flashcards',
          entityType: 'deck',
        },
      });
      continue;
    }

    if (item.tool === 'create_flashcard_deck') {
      const notebookId =
        typeof item.args.notebookRef === 'string'
          ? resolveNotebookId(item.args.notebookRef)
          : lastCreatedNotebookId ?? opts?.activeNotebookId ?? null;
      const title = String(item.args.title || 'Novo baralho');
      const description = String(
        item.args.description || 'Gerado pelo Assistente Gemini'
      );
      const cardsRaw = Array.isArray(item.args.cards) ? item.args.cards : [];

      const deck = store.createDeck({ title, description, notebookId });
      lastCreatedDeckId = deck.id;
      let cardCount = 0;
      for (const c of cardsRaw) {
        if (c && typeof c === 'object') {
          const rec = c as Record<string, unknown>;
          const front = String(rec.front || '').trim();
          const back = String(rec.back || '').trim();
          if (front && back) {
            useWorkspaceStore.getState().addFlashcard({
              deckId: deck.id,
              front,
              back,
              sourcePageId: lastCreatedPageId ?? opts?.activePageId ?? null,
            });
            cardCount += 1;
          }
        }
      }

      const created: CreatedEntityRef = {
        type: 'deck',
        id: deck.id,
        title: deck.title,
      };
      if (item.tempRef) refMap.set(item.tempRef, created);
      refMap.set(deck.title.toLowerCase(), created);

      results.push({
        id: item.id,
        tool: item.tool,
        riskLevel: 'create',
        status: 'executed',
        title: deck.title,
        summary: `${cardCount} flashcard(s) prontos para revisão FSRS`,
        args: item.args,
        tempRef: item.tempRef,
        createdEntityId: deck.id,
        navigation: {
          href: `/study/flashcards/${deck.id}`,
          label: 'Treinar flashcards',
          entityType: 'deck',
        },
      });
      continue;
    }

    if (item.tool === 'create_quiz') {
      const notebookId =
        typeof item.args.notebookRef === 'string'
          ? resolveNotebookId(item.args.notebookRef)
          : lastCreatedNotebookId ?? opts?.activeNotebookId ?? null;
      const title = String(item.args.title || 'Novo quiz');
      const questionsRaw = Array.isArray(item.args.questions)
        ? item.args.questions
        : [];

      const sanitizedQuestions = questionsRaw
        .map((q) => {
          if (!q || typeof q !== 'object') return null;
          const rec = q as Record<string, unknown>;
          const qType = (
            rec.question_type === 'true_false' ||
            rec.question_type === 'short_answer'
              ? rec.question_type
              : 'multiple_choice'
          ) as QuizQuestionType;

          const options =
            qType === 'true_false'
              ? ['Verdadeiro', 'Falso']
              : qType === 'short_answer'
                ? []
                : Array.isArray(rec.options)
                  ? rec.options.map(String).filter(Boolean)
                  : [];

          return {
            question_type: qType,
            prompt: String(rec.prompt || '').trim(),
            options,
            answer_key: String(rec.answer_key || '').trim(),
            explanation: String(rec.explanation || '').trim(),
          };
        })
        .filter(
          (q): q is NonNullable<typeof q> =>
            Boolean(q && q.prompt && q.answer_key)
        );

      const quiz = store.createQuiz({
        title,
        notebookId,
        questions: sanitizedQuestions,
      });

      const created: CreatedEntityRef = {
        type: 'quiz',
        id: quiz.id,
        title: quiz.title,
      };
      if (item.tempRef) refMap.set(item.tempRef, created);
      refMap.set(quiz.title.toLowerCase(), created);

      results.push({
        id: item.id,
        tool: item.tool,
        riskLevel: 'create',
        status: 'executed',
        title: quiz.title,
        summary: `${sanitizedQuestions.length} pergunta(s) interativa(s)`,
        args: item.args,
        tempRef: item.tempRef,
        createdEntityId: quiz.id,
        navigation: {
          href: `/study/quizzes/${quiz.id}`,
          label: 'Iniciar quiz',
          entityType: 'quiz',
        },
      });
      continue;
    }

    if (item.tool === 'navigate_to_view') {
      const destination = String(item.args.destination || 'home');
      const targetRef =
        typeof item.args.targetRef === 'string' ? item.args.targetRef : undefined;
      const customLabel =
        typeof item.args.label === 'string' ? item.args.label : undefined;
      const autoNavigate = Boolean(item.args.autoNavigate);

      const nav = buildNavForDestination(
        destination,
        targetRef,
        customLabel,
        refMap
      );

      if (autoNavigate) {
        opts?.onNavigate?.(nav.href);
      }

      results.push({
        id: item.id,
        tool: item.tool,
        riskLevel: 'navigate',
        status: 'executed',
        title: nav.label,
        summary: autoNavigate
          ? `A navegar para ${nav.href}`
          : 'Atalho rápido pronto a abrir',
        args: item.args,
        navigation: nav,
      });
      continue;
    }

    // Mutate actions (edit / update / delete) -> always require explicit confirmation
    let nav: AgentActionNavigation | undefined;
    if (item.tool === 'update_notebook' || item.tool === 'delete_notebook') {
      const nbId = String(item.args.notebookId || '');
      const nb = store.data.notebooks.find((n) => n.id === nbId);
      if (nb) {
        nav = {
          href: `/notebooks/${nb.id}`,
          label: 'Ver caderno',
          entityType: 'notebook',
        };
      }
    } else if (item.tool === 'edit_page' || item.tool === 'delete_page') {
      const pgId = String(item.args.pageId || '');
      const pg = store.data.pages.find((p) => p.id === pgId);
      if (pg) {
        nav = {
          href: `/pages/${pg.id}`,
          label: 'Ver página',
          entityType: 'page',
        };
      }
    } else if (item.tool === 'delete_quiz') {
      const qId = String(item.args.quizId || '');
      const q = store.data.quizzes.find((itemQ) => itemQ.id === qId);
      if (q) {
        nav = {
          href: `/study/quizzes/${q.id}`,
          label: 'Ver quiz',
          entityType: 'quiz',
        };
      }
    } else if (item.tool === 'delete_flashcard_deck') {
      const dId = String(item.args.deckId || '');
      const d = store.data.decks.find((itemD) => itemD.id === dId);
      if (d) {
        nav = {
          href: `/study/flashcards/${d.id}`,
          label: 'Ver baralho',
          entityType: 'deck',
        };
      }
    }

    results.push({
      id: item.id,
      tool: item.tool,
      riskLevel: 'mutate',
      status: 'pending_confirmation',
      title: item.title,
      summary: item.summary,
      args: item.args,
      navigation: nav,
    });
  }

  return results;
}

export const executePlannedActions = executeAssistantToolOutputs;

function updateMessageAction(
  messageId: string,
  actionId: string,
  updater: (action: AgentActionRecord) => AgentActionRecord
) {
  const store = useWorkspaceStore.getState();
  const msg = store.data.messages.find((m) => m.id === messageId);
  if (!msg || !msg.actions) return;
  const nextActions = msg.actions.map((a) =>
    a.id === actionId ? updater(a) : a
  );
  store.updateMessage(messageId, { actions: nextActions });
}

export function confirmAgentAction(messageId: string, actionId: string) {
  const store = useWorkspaceStore.getState();
  const msg = store.data.messages.find((m) => m.id === messageId);
  const action = msg?.actions?.find((a) => a.id === actionId);
  if (!action || action.status !== 'pending_confirmation') return;

  if (action.tool === 'update_notebook') {
    const nbId = String(action.args.notebookId || '');
    const nb = store.data.notebooks.find((n) => n.id === nbId);
    if (!nb) {
      updateMessageAction(messageId, actionId, (a) => ({
        ...a,
        status: 'failed',
        error: 'Este caderno já não existe.',
      }));
      return;
    }

    const patch: Parameters<typeof store.updateNotebook>[1] = {};
    if (typeof action.args.title === 'string') patch.title = action.args.title;
    if (typeof action.args.description === 'string')
      patch.description = action.args.description;
    if (typeof action.args.color === 'string') patch.color = action.args.color;
    if (typeof action.args.isFavorite === 'boolean')
      patch.is_favorite = action.args.isFavorite;
    if (typeof action.args.archived === 'boolean')
      patch.archived_at = action.args.archived ? new Date().toISOString() : null;

    store.updateNotebook(nb.id, patch);
    updateMessageAction(messageId, actionId, (a) => ({
      ...a,
      status: 'confirmed',
      navigation: {
        href: `/notebooks/${nb.id}`,
        label: 'Abrir caderno',
        entityType: 'notebook',
      },
    }));
    return;
  }

  if (action.tool === 'edit_page') {
    const pageId = String(action.args.pageId || '');
    const existing = store.data.pages.find((p) => p.id === pageId);
    if (!existing) {
      updateMessageAction(messageId, actionId, (a) => ({
        ...a,
        status: 'failed',
        error: 'Esta página já não existe.',
      }));
      return;
    }

    const mode = action.args.mode === 'replace' ? 'replace' : 'append';
    const newTitle =
      typeof action.args.newTitle === 'string' && action.args.newTitle.trim()
        ? action.args.newTitle.trim()
        : existing.title;
    const markdown = String(action.args.contentMarkdown || '');
    const parsedDoc = markdownToTipTapJson(markdown, newTitle);

    let nextContentJson: TipTapNode = parsedDoc;
    if (mode === 'append') {
      const existingBlocks = Array.isArray(existing.content_json.content)
        ? existing.content_json.content
        : [];
      const newBlocks = Array.isArray(parsedDoc.content) ? parsedDoc.content : [];
      nextContentJson = {
        type: 'doc',
        content: [...existingBlocks, ...newBlocks],
      };
    }

    const saved = store.savePageContent({
      pageId: existing.id,
      title: newTitle,
      content_json: nextContentJson,
    });

    if (!saved.ok) {
      updateMessageAction(messageId, actionId, (a) => ({
        ...a,
        status: 'failed',
        error: 'Não foi possível guardar a alteração na página.',
      }));
      return;
    }

    updateMessageAction(messageId, actionId, (a) => ({
      ...a,
      status: 'confirmed',
      navigation: {
        href: `/pages/${existing.id}`,
        label: 'Abrir página',
        entityType: 'page',
      },
    }));
    return;
  }

  if (action.tool === 'delete_notebook') {
    const nbId = String(action.args.notebookId || '');
    store.deleteNotebook(nbId);
    updateMessageAction(messageId, actionId, (a) => ({
      ...a,
      status: 'confirmed',
      navigation: {
        href: '/notebooks',
        label: 'Ver cadernos',
        entityType: 'notebooks',
      },
    }));
    return;
  }

  if (action.tool === 'delete_page') {
    const pageId = String(action.args.pageId || '');
    const pg = store.data.pages.find((p) => p.id === pageId);
    const parentNotebookId = pg?.notebook_id;
    store.deletePage(pageId);
    updateMessageAction(messageId, actionId, (a) => ({
      ...a,
      status: 'confirmed',
      navigation: parentNotebookId
        ? {
            href: `/notebooks/${parentNotebookId}`,
            label: 'Abrir caderno',
            entityType: 'notebook',
          }
        : undefined,
    }));
    return;
  }

  if (action.tool === 'delete_quiz') {
    const quizId = String(action.args.quizId || '');
    store.deleteQuiz(quizId);
    updateMessageAction(messageId, actionId, (a) => ({
      ...a,
      status: 'confirmed',
      navigation: {
        href: '/study',
        label: 'Abrir Sala de Estudo',
        entityType: 'study',
      },
    }));
    return;
  }

  if (action.tool === 'delete_flashcard_deck') {
    const deckId = String(action.args.deckId || '');
    store.deleteDeck(deckId);
    updateMessageAction(messageId, actionId, (a) => ({
      ...a,
      status: 'confirmed',
      navigation: {
        href: '/study',
        label: 'Abrir Sala de Estudo',
        entityType: 'study',
      },
    }));
  }
}

export function cancelAgentAction(messageId: string, actionId: string) {
  updateMessageAction(messageId, actionId, (a) =>
    a.status === 'pending_confirmation' ? { ...a, status: 'cancelled' } : a
  );
}

export function undoAgentAction(messageId: string, actionId: string) {
  const store = useWorkspaceStore.getState();
  const msg = store.data.messages.find((m) => m.id === messageId);
  const action = msg?.actions?.find((a) => a.id === actionId);
  if (!action || action.status !== 'executed' || !action.createdEntityId) {
    return;
  }

  const entityId = action.createdEntityId;
  switch (action.tool) {
    case 'create_notebook':
      store.deleteNotebook(entityId);
      break;
    case 'create_folder':
      store.deleteFolder(entityId);
      break;
    case 'create_page':
      store.deletePage(entityId);
      break;
    case 'add_flashcard':
      store.deleteFlashcard(entityId);
      break;
    case 'create_flashcard_deck':
      store.deleteDeck(entityId);
      break;
    case 'create_quiz':
      store.deleteQuiz(entityId);
      break;
    default:
      return;
  }

  updateMessageAction(messageId, actionId, (a) => ({
    ...a,
    status: 'undone',
  }));
}
