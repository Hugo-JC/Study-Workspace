import { Type, type FunctionDeclaration } from '@google/genai';
import { z } from 'zod';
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
  return {
    currentRoute: opts?.currentRoute,
    activeNotebookId: opts?.activeNotebookId ?? null,
    activePageId: opts?.activePageId ?? data.lastVisitedPageId ?? null,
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
    pages: data.pages.slice(0, 80).map((p) => ({
      id: p.id,
      notebook_id: p.notebook_id,
      folder_id: p.folder_id,
      title: p.title,
      learning_status: p.learning_status,
      tags: p.tags.slice(0, 10),
      preview: p.content_text.slice(0, 240),
      content: p.content_text.slice(0, 7500),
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

export const AGENT_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'read_page_content',
    description:
      'Lê o conteúdo completo atual de uma página existente do espaço de trabalho antes de a editar ou resumir.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        pageId: {
          type: Type.STRING,
          description: 'ID da página existente no manifesto do workspace.',
        },
      },
      required: ['pageId'],
    },
  },
  {
    name: 'get_notebook_details',
    description:
      'Obtém a lista de pastas, páginas, baralhos e quizzes associados a um caderno existente.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        notebookId: {
          type: Type.STRING,
          description: 'ID do caderno existente no manifesto do workspace.',
        },
      },
      required: ['notebookId'],
    },
  },
  {
    name: 'create_notebook',
    description:
      'Cria um novo caderno de estudo. Pode definir um tempRef (ex: "nb_1") para associar páginas, pastas, flashcards ou quizzes criados no mesmo pedido.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        tempRef: {
          type: Type.STRING,
          description:
            'Identificador simbólico temporário opcional (ex: "nb_bio") para reutilizar em create_page, create_folder, create_flashcard_deck ou create_quiz no mesmo turno.',
        },
        title: {
          type: Type.STRING,
          description: 'Título curto e claro do caderno.',
        },
        description: {
          type: Type.STRING,
          description: 'Descrição concisa do conteúdo ou objetivo do caderno.',
        },
        color: {
          type: Type.STRING,
          description:
            'Cor hexadecimal opcional da paleta (#0F766E, #3B82F6, #10B981, #F59E0B, #6366F1, #EF4444).',
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'create_folder',
    description: 'Cria uma pasta organizadora dentro de um caderno existente ou recém-criado.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        tempRef: {
          type: Type.STRING,
          description: 'Identificador simbólico temporário opcional desta pasta (ex: "fld_1").',
        },
        notebookRef: {
          type: Type.STRING,
          description: 'ID de um caderno existente ou tempRef de create_notebook chamado antes.',
        },
        name: {
          type: Type.STRING,
          description: 'Nome da pasta.',
        },
      },
      required: ['notebookRef', 'name'],
    },
  },
  {
    name: 'create_page',
    description:
      'Cria uma nova página de apontamentos em Markdown dentro de um caderno existente ou recém-criado.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        tempRef: {
          type: Type.STRING,
          description: 'Identificador simbólico temporário opcional desta página.',
        },
        notebookRef: {
          type: Type.STRING,
          description: 'ID de um caderno existente ou tempRef de create_notebook chamado no mesmo pedido.',
        },
        folderRef: {
          type: Type.STRING,
          description: 'ID ou tempRef opcional da pasta onde guardar a página.',
        },
        title: {
          type: Type.STRING,
          description: 'Título da página.',
        },
        contentMarkdown: {
          type: Type.STRING,
          description:
            'Conteúdo inicial estruturado em Markdown claro (títulos, parágrafos, listas e pontos-chave).',
        },
        tags: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Etiquetas curtas opcionais.',
        },
      },
      required: ['notebookRef', 'title', 'contentMarkdown'],
    },
  },
  {
    name: 'create_flashcard_deck',
    description:
      'Cria um baralho de flashcards pronto para repetição espaçada (FSRS), opcionalmente ligado a um caderno.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Título do baralho de flashcards.',
        },
        description: {
          type: Type.STRING,
          description: 'Breve descrição do baralho.',
        },
        notebookRef: {
          type: Type.STRING,
          description: 'ID ou tempRef opcional do caderno associado.',
        },
        cards: {
          type: Type.ARRAY,
          description: 'Lista de 3 a 10 cartões frente/verso.',
          items: {
            type: Type.OBJECT,
            properties: {
              front: { type: Type.STRING, description: 'Pergunta ou conceito na frente.' },
              back: { type: Type.STRING, description: 'Resposta objetiva no verso.' },
            },
            required: ['front', 'back'],
          },
        },
      },
      required: ['title', 'cards'],
    },
  },
  {
    name: 'create_quiz',
    description:
      'Cria um quiz completo e interativo na Sala de Estudo com perguntas de escolha múltipla, verdadeiro/falso e resposta curta.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Título do quiz.',
        },
        notebookRef: {
          type: Type.STRING,
          description: 'ID ou tempRef opcional do caderno associado.',
        },
        questions: {
          type: Type.ARRAY,
          description: 'Lista de 3 a 10 perguntas variadas.',
          items: {
            type: Type.OBJECT,
            properties: {
              question_type: {
                type: Type.STRING,
                enum: ['multiple_choice', 'true_false', 'short_answer'],
                description: 'Tipo de pergunta.',
              },
              prompt: { type: Type.STRING, description: 'Enunciado da pergunta.' },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  '4 opções para multiple_choice, ["Verdadeiro","Falso"] para true_false, ou [] para short_answer.',
              },
              answer_key: {
                type: Type.STRING,
                description: 'Resposta correta exata (deve corresponder a uma opção nos casos fechados).',
              },
              explanation: {
                type: Type.STRING,
                description: 'Explicação pedagógica curta da resposta.',
              },
            },
            required: ['question_type', 'prompt', 'options', 'answer_key', 'explanation'],
          },
        },
      },
      required: ['title', 'questions'],
    },
  },
  {
    name: 'update_notebook',
    description:
      'Propõe a edição de um caderno existente (título, descrição, cor, favorito ou arquivo). Exige confirmação do utilizador antes de aplicar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        notebookId: {
          type: Type.STRING,
          description: 'ID do caderno existente a editar.',
        },
        title: { type: Type.STRING, description: 'Novo título opcional.' },
        description: { type: Type.STRING, description: 'Nova descrição opcional.' },
        color: { type: Type.STRING, description: 'Nova cor hexadecimal opcional.' },
        isFavorite: { type: Type.BOOLEAN, description: 'Marcar ou desmarcar favorito.' },
        archived: { type: Type.BOOLEAN, description: 'Arquivar ou restaurar caderno.' },
      },
      required: ['notebookId'],
    },
  },
  {
    name: 'edit_page',
    description:
      'Propõe editar uma página existente (substituir conteúdo ou acrescentar nova secção/notas em Markdown). Exige confirmação explícita do utilizador.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        pageId: {
          type: Type.STRING,
          description: 'ID da página existente a editar.',
        },
        mode: {
          type: Type.STRING,
          enum: ['append', 'replace'],
          description: '"append" para acrescentar ao fim da página ou "replace" para reescrever.',
        },
        newTitle: {
          type: Type.STRING,
          description: 'Novo título opcional para a página.',
        },
        contentMarkdown: {
          type: Type.STRING,
          description: 'Conteúdo Markdown a acrescentar ou substituir.',
        },
      },
      required: ['pageId', 'mode', 'contentMarkdown'],
    },
  },
  {
    name: 'delete_notebook',
    description:
      'Propõe apagar um caderno existente e todas as suas páginas. Exige confirmação explícita do utilizador.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        notebookId: { type: Type.STRING, description: 'ID do caderno a apagar.' },
      },
      required: ['notebookId'],
    },
  },
  {
    name: 'delete_page',
    description:
      'Propõe apagar uma página existente. Exige confirmação explícita do utilizador.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        pageId: { type: Type.STRING, description: 'ID da página a apagar.' },
      },
      required: ['pageId'],
    },
  },
  {
    name: 'delete_quiz',
    description: 'Propõe apagar um quiz existente. Exige confirmação explícita do utilizador.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        quizId: { type: Type.STRING, description: 'ID do quiz a apagar.' },
      },
      required: ['quizId'],
    },
  },
  {
    name: 'delete_flashcard_deck',
    description:
      'Propõe apagar um baralho de flashcards existente. Exige confirmação explícita do utilizador.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        deckId: { type: Type.STRING, description: 'ID do baralho a apagar.' },
      },
      required: ['deckId'],
    },
  },
  {
    name: 'navigate_to_view',
    description:
      'Abre ou cria um botão de acesso direto para qualquer secção ou recurso do espaço de trabalho (início, cadernos, página, quiz, flashcards, biblioteca, progresso ou definições).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        destination: {
          type: Type.STRING,
          enum: [
            'home',
            'notebooks',
            'notebook',
            'page',
            'study',
            'flashcard_deck',
            'quiz',
            'library',
            'progress',
            'settings',
          ],
          description: 'Destino da navegação.',
        },
        targetRef: {
          type: Type.STRING,
          description:
            'ID ou tempRef do recurso quando destination for notebook, page, flashcard_deck ou quiz.',
        },
        label: {
          type: Type.STRING,
          description: 'Rótulo curto opcional do botão (ex: "Abrir Cibersegurança").',
        },
        autoNavigate: {
          type: Type.BOOLEAN,
          description:
            'True apenas quando o utilizador pediu explicitamente para abrir/ir para essa vista imediatamente; false quando apenas oferece um atalho opcional.',
        },
      },
      required: ['destination'],
    },
  },
];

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

const createNotebookArgsSchema = z.object({
  tempRef: z.string().max(60).optional(),
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(300).optional().default(''),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional()
    .default('#0F766E'),
});

const createFolderArgsSchema = z.object({
  tempRef: z.string().max(60).optional(),
  notebookRef: z.string().trim().min(1),
  name: z.string().trim().min(1).max(80),
});

const createPageArgsSchema = z.object({
  tempRef: z.string().max(60).optional(),
  notebookRef: z.string().trim().min(1),
  folderRef: z.string().optional(),
  title: z.string().trim().min(1).max(140),
  contentMarkdown: z.string().max(25000).default(''),
  tags: z.array(z.string().trim().max(30)).max(8).optional().default([]),
});

const createFlashcardDeckArgsSchema = z.object({
  title: z.string().trim().min(1).max(140),
  description: z.string().trim().max(300).optional().default(''),
  notebookRef: z.string().optional(),
  cards: z
    .array(
      z.object({
        front: z.string().trim().min(1).max(500),
        back: z.string().trim().min(1).max(1000),
      })
    )
    .min(1)
    .max(15),
});

const createQuizArgsSchema = z.object({
  title: z.string().trim().min(1).max(140),
  notebookRef: z.string().optional(),
  questions: z
    .array(
      z.object({
        question_type: z.enum(['multiple_choice', 'true_false', 'short_answer']),
        prompt: z.string().trim().min(1).max(600),
        options: z.array(z.string().trim().max(240)).max(6).default([]),
        answer_key: z.string().trim().min(1).max(300),
        explanation: z.string().trim().max(600).default(''),
      })
    )
    .min(1)
    .max(15),
});

const updateNotebookArgsSchema = z.object({
  notebookId: z.string().trim().min(1),
  title: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().max(300).optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
  isFavorite: z.boolean().optional(),
  archived: z.boolean().optional(),
});

const editPageArgsSchema = z.object({
  pageId: z.string().trim().min(1),
  mode: z.enum(['append', 'replace']).default('append'),
  newTitle: z.string().trim().min(1).max(140).optional(),
  contentMarkdown: z.string().trim().min(1).max(25000),
});

const deleteNotebookArgsSchema = z.object({
  notebookId: z.string().trim().min(1),
});

const deletePageArgsSchema = z.object({
  pageId: z.string().trim().min(1),
});

const deleteQuizArgsSchema = z.object({
  quizId: z.string().trim().min(1),
});

const deleteFlashcardDeckArgsSchema = z.object({
  deckId: z.string().trim().min(1),
});

const navigateArgsSchema = z.object({
  destination: z.enum([
    'home',
    'notebooks',
    'notebook',
    'page',
    'study',
    'flashcard_deck',
    'quiz',
    'library',
    'progress',
    'settings',
  ]),
  targetRef: z.string().optional(),
  label: z.string().trim().max(60).optional(),
  autoNavigate: z.boolean().optional().default(false),
});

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
  const safeObj =
    rawArgs && typeof rawArgs === 'object'
      ? (rawArgs as Record<string, unknown>)
      : {};

  switch (name) {
    case 'create_notebook': {
      const parsed = createNotebookArgsSchema.safeParse(safeObj);
      if (!parsed.success) return null;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'create_notebook',
        riskLevel: 'create',
        title: `Caderno "${parsed.data.title}"`,
        summary: parsed.data.description || 'Novo caderno de estudo',
        args: parsed.data,
        tempRef: parsed.data.tempRef,
      };
    }

    case 'create_folder': {
      const parsed = createFolderArgsSchema.safeParse(safeObj);
      if (!parsed.success) return null;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'create_folder',
        riskLevel: 'create',
        title: `Pasta "${parsed.data.name}"`,
        summary: 'Organização de caderno',
        args: parsed.data,
        tempRef: parsed.data.tempRef,
      };
    }

    case 'create_page': {
      const parsed = createPageArgsSchema.safeParse(safeObj);
      if (!parsed.success) return null;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'create_page',
        riskLevel: 'create',
        title: `Página "${parsed.data.title}"`,
        summary: 'Apontamento estruturado criado no editor',
        args: parsed.data,
        tempRef: parsed.data.tempRef,
      };
    }

    case 'create_flashcard_deck': {
      const parsed = createFlashcardDeckArgsSchema.safeParse(safeObj);
      if (!parsed.success) return null;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'create_flashcard_deck',
        riskLevel: 'create',
        title: parsed.data.title,
        summary: `${parsed.data.cards.length} flashcard(s) prontos para revisão FSRS`,
        args: parsed.data,
      };
    }

    case 'create_quiz': {
      const parsed = createQuizArgsSchema.safeParse(safeObj);
      if (!parsed.success) return null;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'create_quiz',
        riskLevel: 'create',
        title: parsed.data.title,
        summary: `${parsed.data.questions.length} pergunta(s) interativa(s)`,
        args: parsed.data,
      };
    }

    case 'update_notebook': {
      const parsed = updateNotebookArgsSchema.safeParse(safeObj);
      if (!parsed.success) return null;
      const nb = manifest?.notebooks.find(
        (n) =>
          n.id === parsed.data.notebookId ||
          n.title.toLowerCase() === parsed.data.notebookId.toLowerCase()
      );
      const targetName = nb?.title || parsed.data.title || parsed.data.notebookId;
      const changes: string[] = [];
      if (parsed.data.title) changes.push(`título "${parsed.data.title}"`);
      if (parsed.data.description !== undefined) changes.push('descrição');
      if (parsed.data.isFavorite !== undefined)
        changes.push(parsed.data.isFavorite ? 'marcar favorito' : 'remover favorito');
      if (parsed.data.archived !== undefined)
        changes.push(parsed.data.archived ? 'arquivar' : 'restaurar');
      if (parsed.data.color) changes.push('cor');
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'update_notebook',
        riskLevel: 'mutate',
        title: `Editar caderno "${targetName}"`,
        summary: changes.length > 0 ? `Alterar: ${changes.join(', ')}` : 'Atualizar caderno',
        args: { ...parsed.data, notebookId: nb?.id || parsed.data.notebookId },
      };
    }

    case 'edit_page': {
      const parsed = editPageArgsSchema.safeParse(safeObj);
      if (!parsed.success) return null;
      const pg = manifest?.pages.find(
        (p) =>
          p.id === parsed.data.pageId ||
          p.title.toLowerCase() === parsed.data.pageId.toLowerCase()
      );
      const targetTitle = pg?.title || parsed.data.newTitle || parsed.data.pageId;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'edit_page',
        riskLevel: 'mutate',
        title: `Editar página "${targetTitle}"`,
        summary:
          parsed.data.mode === 'replace'
            ? 'Substituir conteúdo da página'
            : 'Acrescentar nova secção ao fim da página',
        args: { ...parsed.data, pageId: pg?.id || parsed.data.pageId },
      };
    }

    case 'delete_notebook': {
      const parsed = deleteNotebookArgsSchema.safeParse(safeObj);
      if (!parsed.success) return null;
      const nb = manifest?.notebooks.find(
        (n) =>
          n.id === parsed.data.notebookId ||
          n.title.toLowerCase() === parsed.data.notebookId.toLowerCase()
      );
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'delete_notebook',
        riskLevel: 'mutate',
        title: `Apagar caderno "${nb?.title || parsed.data.notebookId}"`,
        summary: 'Remove o caderno e as suas páginas associadas',
        args: { notebookId: nb?.id || parsed.data.notebookId },
      };
    }

    case 'delete_page': {
      const parsed = deletePageArgsSchema.safeParse(safeObj);
      if (!parsed.success) return null;
      const pg = manifest?.pages.find(
        (p) =>
          p.id === parsed.data.pageId ||
          p.title.toLowerCase() === parsed.data.pageId.toLowerCase()
      );
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'delete_page',
        riskLevel: 'mutate',
        title: `Apagar página "${pg?.title || parsed.data.pageId}"`,
        summary: 'Remove a página e respetivas subpáginas',
        args: { pageId: pg?.id || parsed.data.pageId },
      };
    }

    case 'delete_quiz': {
      const parsed = deleteQuizArgsSchema.safeParse(safeObj);
      if (!parsed.success) return null;
      const q = manifest?.quizzes.find(
        (item) =>
          item.id === parsed.data.quizId ||
          item.title.toLowerCase() === parsed.data.quizId.toLowerCase()
      );
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'delete_quiz',
        riskLevel: 'mutate',
        title: `Apagar quiz "${q?.title || parsed.data.quizId}"`,
        summary: 'Remove o quiz e o histórico de tentativas',
        args: { quizId: q?.id || parsed.data.quizId },
      };
    }

    case 'delete_flashcard_deck': {
      const parsed = deleteFlashcardDeckArgsSchema.safeParse(safeObj);
      if (!parsed.success) return null;
      const deck = manifest?.decks.find(
        (d) =>
          d.id === parsed.data.deckId ||
          d.title.toLowerCase() === parsed.data.deckId.toLowerCase()
      );
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'delete_flashcard_deck',
        riskLevel: 'mutate',
        title: `Apagar baralho "${deck?.title || parsed.data.deckId}"`,
        summary: 'Remove o baralho e os seus cartões',
        args: { deckId: deck?.id || parsed.data.deckId },
      };
    }

    case 'navigate_to_view': {
      const parsed = navigateArgsSchema.safeParse(safeObj);
      if (!parsed.success) return null;
      return {
        id: `act-${crypto.randomUUID()}`,
        tool: 'navigate_to_view',
        riskLevel: 'navigate',
        title: parsed.data.label || 'Acesso direto',
        summary: 'Atalho de navegação no workspace',
        args: parsed.data,
      };
    }

    default:
      return null;
  }
}
