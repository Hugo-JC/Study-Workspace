import type { FunctionDeclaration } from '@google/genai';
import { z } from 'zod';
import {
  AGENT_TOOL_DECLARATIONS,
  validateAgentToolArgs,
  type AddFlashcardArgs,
  type CreateFlashcardDeckArgs,
  type CreateFolderArgs,
  type CreateNotebookArgs,
  type CreatePageArgs,
  type CreateQuizArgs,
  type DeleteFlashcardDeckArgs,
  type DeleteNotebookArgs,
  type DeletePageArgs,
  type DeleteQuizArgs,
  type EditNotebookArgs,
  type EditPageArgs,
  type NavigateArgs,
} from '@/features/assistant/action-definitions';
import type {
  AgentActionNavigation,
  AgentActionRisk,
  AgentToolName,
  WorkspaceSnapshot,
} from '@/types/workspace';

export interface WorkspaceManifestPage {
  id: string;
  notebook_id: string;
  folder_id: string | null;
  title: string;
  learning_status: string;
  tags: string[];
  preview: string;
  content: string;
}

export interface WorkspaceManifest {
  currentRoute?: string;
  activeNotebookId?: string | null;
  activePageId?: string | null;
  notebooks: Array<{
    id: string;
    title: string;
    description: string;
    is_favorite: boolean;
    archived: boolean;
  }>;
  folders: Array<{
    id: string;
    notebook_id: string;
    name: string;
  }>;
  pages: WorkspaceManifestPage[];
  decks: Array<{
    id: string;
    notebook_id: string | null;
    title: string;
    cardCount: number;
  }>;
  quizzes: Array<{
    id: string;
    notebook_id: string | null;
    title: string;
    questionCount: number;
  }>;
  sources: Array<{
    id: string;
    title: string;
    source_type: string;
    ai_enabled: boolean;
    notebook_ids: string[];
  }>;
}

export const workspaceManifestSchema = z.object({
  currentRoute: z.string().max(200).optional(),
  activeNotebookId: z.string().nullable().optional(),
  activePageId: z.string().nullable().optional(),
  notebooks: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        description: z.string().default(''),
        is_favorite: z.boolean().default(false),
        archived: z.boolean().default(false),
      })
    )
    .max(60)
    .default([]),
  folders: z
    .array(
      z.object({
        id: z.string(),
        notebook_id: z.string(),
        name: z.string(),
      })
    )
    .max(120)
    .default([]),
  pages: z
    .array(
      z.object({
        id: z.string(),
        notebook_id: z.string(),
        folder_id: z.string().nullable().default(null),
        title: z.string(),
        learning_status: z.string().default('not_started'),
        tags: z.array(z.string()).default([]),
        preview: z.string().max(320).default(''),
        content: z.string().max(8000).default(''),
      })
    )
    .max(80)
    .default([]),
  decks: z
    .array(
      z.object({
        id: z.string(),
        notebook_id: z.string().nullable().default(null),
        title: z.string(),
        cardCount: z.number().int().nonnegative().default(0),
      })
    )
    .max(60)
    .default([]),
  quizzes: z
    .array(
      z.object({
        id: z.string(),
        notebook_id: z.string().nullable().default(null),
        title: z.string(),
        questionCount: z.number().int().nonnegative().default(0),
      })
    )
    .max(60)
    .default([]),
  sources: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        source_type: z.string(),
        ai_enabled: z.boolean().default(true),
        notebook_ids: z.array(z.string()).default([]),
      })
    )
    .max(60)
    .default([]),
});

export function buildWorkspaceManifest(
  data: WorkspaceSnapshot,
  opts?: {
    currentRoute?: string;
    activeNotebookId?: string | null;
    activePageId?: string | null;
  }
): WorkspaceManifest {
  const activePageId = opts?.activePageId ?? data.lastVisitedPageId ?? null;
  const activeNotebookId = opts?.activeNotebookId ?? null;

  const prioritizedPages = [...data.pages]
    .sort((a, b) => {
      const aScore =
        (a.id === activePageId ? 4 : 0) +
        (activeNotebookId && a.notebook_id === activeNotebookId ? 2 : 0);
      const bScore =
        (b.id === activePageId ? 4 : 0) +
        (activeNotebookId && b.notebook_id === activeNotebookId ? 2 : 0);
      if (aScore !== bScore) return bScore - aScore;
      return b.updated_at.localeCompare(a.updated_at);
    })
    .slice(0, 80);

  return {
    currentRoute: opts?.currentRoute,
    activeNotebookId,
    activePageId,
    notebooks: data.notebooks.slice(0, 60).map((nb) => ({
      id: nb.id,
      title: nb.title,
      description: nb.description.slice(0, 200),
      is_favorite: nb.is_favorite,
      archived: Boolean(nb.archived_at),
    })),
    folders: data.folders.slice(0, 120).map((f) => ({
      id: f.id,
      notebook_id: f.notebook_id,
      name: f.name,
    })),
    pages: prioritizedPages.map((p, idx) => ({
      id: p.id,
      notebook_id: p.notebook_id,
      folder_id: p.folder_id,
      title: p.title,
      learning_status: p.learning_status,
      tags: p.tags.slice(0, 10),
      preview: p.content_text.slice(0, 240),
      content: idx < 20 ? p.content_text.slice(0, 4500) : '',
    })),
    decks: data.decks.slice(0, 60).map((d) => ({
      id: d.id,
      notebook_id: d.notebook_id,
      title: d.title,
      cardCount: data.flashcards.filter((c) => c.deck_id === d.id && !c.archived)
        .length,
    })),
    quizzes: data.quizzes.slice(0, 60).map((q) => ({
      id: q.id,
      notebook_id: q.notebook_id,
      title: q.title,
      questionCount: data.quizQuestions.filter((qq) => qq.quiz_id === q.id).length,
    })),
    sources: data.sources.slice(0, 60).map((s) => ({
      id: s.id,
      title: s.title,
      source_type: s.source_type,
      ai_enabled: s.ai_enabled,
      notebook_ids: s.notebook_ids,
    })),
  };
}

export const AGENT_FUNCTION_DECLARATIONS: FunctionDeclaration[] =
  AGENT_TOOL_DECLARATIONS;

export const SERVER_READ_TOOL_NAMES = new Set([
  'read_page_content',
  'get_notebook_details',
]);

export function executeServerReadTool(
  name: string,
  args: Record<string, unknown>,
  manifest?: WorkspaceManifest
): Record<string, unknown> {
  if (!manifest) {
    return { error: 'Manifesto do workspace não disponível.' };
  }

  if (name === 'read_page_content') {
    const pageId = String(args.pageId || '');
    const page =
      manifest.pages.find((p) => p.id === pageId) ||
      manifest.pages.find(
        (p) => p.title.toLowerCase() === pageId.trim().toLowerCase()
      );
    if (!page) {
      return { error: `Página "${pageId}" não encontrada.` };
    }
    const notebook = manifest.notebooks.find((n) => n.id === page.notebook_id);
    return {
      id: page.id,
      title: page.title,
      notebookId: page.notebook_id,
      notebookTitle: notebook?.title || null,
      learningStatus: page.learning_status,
      tags: page.tags,
      content: page.content || page.preview || '(Página sem texto)',
    };
  }

  if (name === 'get_notebook_details') {
    const notebookId = String(args.notebookId || '');
    const notebook =
      manifest.notebooks.find((n) => n.id === notebookId) ||
      manifest.notebooks.find(
        (n) => n.title.toLowerCase() === notebookId.trim().toLowerCase()
      );
    if (!notebook) {
      return { error: `Caderno "${notebookId}" não encontrado.` };
    }
    return {
      notebook,
      folders: manifest.folders.filter((f) => f.notebook_id === notebook.id),
      pages: manifest.pages
        .filter((p) => p.notebook_id === notebook.id)
        .map((p) => ({
          id: p.id,
          title: p.title,
          learning_status: p.learning_status,
          preview: p.preview,
        })),
      decks: manifest.decks.filter((d) => d.notebook_id === notebook.id),
      quizzes: manifest.quizzes.filter((q) => q.notebook_id === notebook.id),
    };
  }

  return { error: `Ferramenta de leitura desconhecida: ${name}` };
}

export interface PlannedAgentAction {
  id: string;
  tool: AgentToolName;
  riskLevel: AgentActionRisk;
  title: string;
  summary: string;
  args: Record<string, unknown>;
  tempRef?: string;
  navigationHint?: AgentActionNavigation;
}

export function validateToolCallToPlannedAction(
  name: string,
  rawArgs: unknown,
  manifest?: WorkspaceManifest
): PlannedAgentAction | null {
  const validated = validateAgentToolArgs(name, rawArgs);
  if (!validated) return null;

  switch (validated.tool) {
    case 'create_notebook': {
      const data = validated.data as CreateNotebookArgs;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'create_notebook',
        riskLevel: 'create',
        title: `Caderno "${data.title}"`,
        summary: data.description || 'Novo caderno de estudo',
        args: data,
        tempRef: data.tempRef,
      };
    }

    case 'create_folder': {
      const data = validated.data as CreateFolderArgs;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'create_folder',
        riskLevel: 'create',
        title: `Pasta "${data.name}"`,
        summary: 'Organização de caderno',
        args: data,
        tempRef: data.tempRef,
      };
    }

    case 'create_page': {
      const data = validated.data as CreatePageArgs;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'create_page',
        riskLevel: 'create',
        title: `Página "${data.title}"`,
        summary: 'Apontamento estruturado criado no editor',
        args: data,
        tempRef: data.tempRef,
      };
    }

    case 'add_flashcard': {
      const data = validated.data as AddFlashcardArgs;
      const previewFront =
        data.front.length > 48 ? `${data.front.slice(0, 45).trim()}…` : data.front;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'add_flashcard',
        riskLevel: 'create',
        title: `Flashcard "${previewFront}"`,
        summary: data.deckTitle
          ? `Adicionado ao baralho "${data.deckTitle}"`
          : 'Cartão pronto para revisão FSRS',
        args: data,
        tempRef: data.tempRef,
      };
    }

    case 'create_flashcard_deck': {
      const data = validated.data as CreateFlashcardDeckArgs;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'create_flashcard_deck',
        riskLevel: 'create',
        title: data.title,
        summary: `${data.cards.length} flashcard(s) prontos para revisão FSRS`,
        args: data,
        tempRef: data.tempRef,
      };
    }

    case 'create_quiz': {
      const data = validated.data as CreateQuizArgs;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'create_quiz',
        riskLevel: 'create',
        title: data.title,
        summary: `${data.questions.length} pergunta(s) interativa(s)`,
        args: data,
        tempRef: data.tempRef,
      };
    }

    case 'update_notebook': {
      const data = validated.data as EditNotebookArgs;
      const nb = manifest?.notebooks.find(
        (n) =>
          n.id === data.notebookId ||
          n.title.toLowerCase() === data.notebookId.toLowerCase()
      );
      const targetName = nb?.title || data.title || data.notebookId;
      const changes: string[] = [];
      if (data.title) changes.push(`título "${data.title}"`);
      if (data.description !== undefined) changes.push('descrição');
      if (data.isFavorite !== undefined)
        changes.push(data.isFavorite ? 'marcar favorito' : 'remover favorito');
      if (data.archived !== undefined)
        changes.push(data.archived ? 'arquivar' : 'restaurar');
      if (data.color) changes.push('cor');
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'update_notebook',
        riskLevel: 'mutate',
        title: `Editar caderno "${targetName}"`,
        summary: changes.length > 0 ? `Alterar: ${changes.join(', ')}` : 'Atualizar caderno',
        args: { ...data, notebookId: nb?.id || data.notebookId },
      };
    }

    case 'edit_page': {
      const data = validated.data as EditPageArgs;
      const pg = manifest?.pages.find(
        (p) =>
          p.id === data.pageId ||
          p.title.toLowerCase() === data.pageId.toLowerCase()
      );
      const targetTitle = pg?.title || data.newTitle || data.pageId;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'edit_page',
        riskLevel: 'mutate',
        title: `Editar página "${targetTitle}"`,
        summary:
          data.mode === 'replace'
            ? 'Substituir conteúdo da página'
            : 'Acrescentar nova secção ao fim da página',
        args: { ...data, pageId: pg?.id || data.pageId },
      };
    }

    case 'delete_notebook': {
      const data = validated.data as DeleteNotebookArgs;
      const nb = manifest?.notebooks.find(
        (n) =>
          n.id === data.notebookId ||
          n.title.toLowerCase() === data.notebookId.toLowerCase()
      );
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'delete_notebook',
        riskLevel: 'mutate',
        title: `Apagar caderno "${nb?.title || data.notebookId}"`,
        summary: 'Remove o caderno e as suas páginas associadas',
        args: { notebookId: nb?.id || data.notebookId },
      };
    }

    case 'delete_page': {
      const data = validated.data as DeletePageArgs;
      const pg = manifest?.pages.find(
        (p) =>
          p.id === data.pageId ||
          p.title.toLowerCase() === data.pageId.toLowerCase()
      );
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'delete_page',
        riskLevel: 'mutate',
        title: `Apagar página "${pg?.title || data.pageId}"`,
        summary: 'Remove a página e respetivas subpáginas',
        args: { pageId: pg?.id || data.pageId },
      };
    }

    case 'delete_quiz': {
      const data = validated.data as DeleteQuizArgs;
      const q = manifest?.quizzes.find(
        (item) =>
          item.id === data.quizId ||
          item.title.toLowerCase() === data.quizId.toLowerCase()
      );
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'delete_quiz',
        riskLevel: 'mutate',
        title: `Apagar quiz "${q?.title || data.quizId}"`,
        summary: 'Remove o quiz e o histórico de tentativas',
        args: { quizId: q?.id || data.quizId },
      };
    }

    case 'delete_flashcard_deck': {
      const data = validated.data as DeleteFlashcardDeckArgs;
      const deck = manifest?.decks.find(
        (d) =>
          d.id === data.deckId ||
          d.title.toLowerCase() === data.deckId.toLowerCase()
      );
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'delete_flashcard_deck',
        riskLevel: 'mutate',
        title: `Apagar baralho "${deck?.title || data.deckId}"`,
        summary: 'Remove o baralho e os seus cartões',
        args: { deckId: deck?.id || data.deckId },
      };
    }

    case 'navigate_to_view': {
      const data = validated.data as NavigateArgs;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'navigate_to_view',
        riskLevel: 'navigate',
        title: data.label || 'Acesso direto',
        summary: 'Atalho de navegação no workspace',
        args: data,
      };
    }
  }
}
