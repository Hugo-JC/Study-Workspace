import { Type, type FunctionDeclaration } from '@google/genai';
import { z } from 'zod';
import type { AgentActionRisk, AgentToolName, QuizQuestionType } from '@/types/workspace';

// ---------------------------------------------------------------------------
// Zod Schemas for Executable Agent Actions
// ---------------------------------------------------------------------------

export const createNotebookSchema = z.object({
  tempRef: z.string().trim().max(60).optional(),
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(300).optional().default(''),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional()
    .default('#0F766E'),
});

export const editNotebookSchema = z
  .object({
    notebookId: z.string().trim().min(1).optional(),
    notebookRef: z.string().trim().min(1).optional(),
    title: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(300).optional(),
    color: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    isFavorite: z.boolean().optional(),
    archived: z.boolean().optional(),
  })
  .refine((data) => Boolean(data.notebookId || data.notebookRef), {
    message: 'É necessário indicar notebookId ou notebookRef.',
  })
  .transform((data) => ({
    notebookId: data.notebookId ?? data.notebookRef ?? '',
    title: data.title,
    description: data.description,
    color: data.color,
    isFavorite: data.isFavorite,
    archived: data.archived,
  }));

export const deleteNotebookSchema = z
  .object({
    notebookId: z.string().trim().min(1).optional(),
    notebookRef: z.string().trim().min(1).optional(),
  })
  .refine((data) => Boolean(data.notebookId || data.notebookRef), {
    message: 'É necessário indicar notebookId ou notebookRef.',
  })
  .transform((data) => ({
    notebookId: data.notebookId ?? data.notebookRef ?? '',
  }));

export const createFolderSchema = z.object({
  tempRef: z.string().trim().max(60).optional(),
  notebookRef: z.string().trim().min(1),
  name: z.string().trim().min(1).max(80),
});

export const createPageSchema = z.object({
  tempRef: z.string().trim().max(60).optional(),
  notebookRef: z.string().trim().min(1),
  folderRef: z.string().trim().optional(),
  title: z.string().trim().min(1).max(140),
  contentMarkdown: z.string().max(25000).default(''),
  tags: z.array(z.string().trim().max(30)).max(8).optional().default([]),
});

export const editPageSchema = z.object({
  pageId: z.string().trim().min(1),
  mode: z.enum(['append', 'replace']).default('append'),
  newTitle: z.string().trim().min(1).max(140).optional(),
  contentMarkdown: z.string().trim().min(1).max(25000),
});

export const deletePageSchema = z.object({
  pageId: z.string().trim().min(1),
});

export const addFlashcardSchema = z.object({
  tempRef: z.string().trim().max(60).optional(),
  deckRef: z.string().trim().optional(),
  deckTitle: z.string().trim().max(140).optional(),
  notebookRef: z.string().trim().optional(),
  sourcePageRef: z.string().trim().optional(),
  front: z.string().trim().min(1).max(500),
  back: z.string().trim().min(1).max(1000),
});

export const createFlashcardDeckSchema = z.object({
  tempRef: z.string().trim().max(60).optional(),
  title: z.string().trim().min(1).max(140),
  description: z.string().trim().max(300).optional().default(''),
  notebookRef: z.string().trim().optional(),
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

export const deleteFlashcardDeckSchema = z.object({
  deckId: z.string().trim().min(1),
});

export const quizQuestionPayloadSchema = z.object({
  question_type: z.enum(['multiple_choice', 'true_false', 'short_answer']),
  prompt: z.string().trim().min(1).max(600),
  options: z.array(z.string().trim().max(240)).max(6).default([]),
  answer_key: z.string().trim().min(1).max(300),
  explanation: z.string().trim().max(600).default(''),
});

export const createQuizSchema = z.object({
  tempRef: z.string().trim().max(60).optional(),
  title: z.string().trim().min(1).max(140),
  notebookRef: z.string().trim().optional(),
  questions: z.array(quizQuestionPayloadSchema).min(1).max(15),
});

export const deleteQuizSchema = z.object({
  quizId: z.string().trim().min(1),
});

export const navigateDestinationSchema = z.enum([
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
]);

export const navigateSchema = z.object({
  destination: navigateDestinationSchema,
  targetRef: z.string().trim().optional(),
  label: z.string().trim().max(60).optional(),
  autoNavigate: z.boolean().optional().default(false),
});

// ---------------------------------------------------------------------------
// TypeScript Interfaces for Agent Actions & Multi-Step Plans
// ---------------------------------------------------------------------------

export type CreateNotebookArgs = z.infer<typeof createNotebookSchema>;
export type EditNotebookArgs = z.infer<typeof editNotebookSchema>;
export type DeleteNotebookArgs = z.infer<typeof deleteNotebookSchema>;
export type CreateFolderArgs = z.infer<typeof createFolderSchema>;
export type CreatePageArgs = z.infer<typeof createPageSchema>;
export type EditPageArgs = z.infer<typeof editPageSchema>;
export type DeletePageArgs = z.infer<typeof deletePageSchema>;
export type AddFlashcardArgs = z.infer<typeof addFlashcardSchema>;
export type CreateFlashcardDeckArgs = z.infer<typeof createFlashcardDeckSchema>;
export type DeleteFlashcardDeckArgs = z.infer<typeof deleteFlashcardDeckSchema>;
export type CreateQuizArgs = z.infer<typeof createQuizSchema>;
export type DeleteQuizArgs = z.infer<typeof deleteQuizSchema>;
export type NavigateDestination = z.infer<typeof navigateDestinationSchema>;
export type NavigateArgs = z.infer<typeof navigateSchema>;

export interface QuizQuestionDraft {
  question_type: QuizQuestionType;
  prompt: string;
  options: string[];
  answer_key: string;
  explanation: string;
}

export type AgentActionKey =
  | 'createNotebook'
  | 'editNotebook'
  | 'deleteNotebook'
  | 'createFolder'
  | 'createPage'
  | 'editPage'
  | 'deletePage'
  | 'addFlashcard'
  | 'createFlashcardDeck'
  | 'deleteFlashcardDeck'
  | 'createQuiz'
  | 'deleteQuiz'
  | 'navigate';

export interface CreateNotebookAction {
  action: 'createNotebook';
  tool: 'create_notebook';
  args: CreateNotebookArgs;
}

export interface EditNotebookAction {
  action: 'editNotebook';
  tool: 'update_notebook';
  args: EditNotebookArgs;
}

export interface DeleteNotebookAction {
  action: 'deleteNotebook';
  tool: 'delete_notebook';
  args: DeleteNotebookArgs;
}

export interface CreateFolderAction {
  action: 'createFolder';
  tool: 'create_folder';
  args: CreateFolderArgs;
}

export interface CreatePageAction {
  action: 'createPage';
  tool: 'create_page';
  args: CreatePageArgs;
}

export interface EditPageAction {
  action: 'editPage';
  tool: 'edit_page';
  args: EditPageArgs;
}

export interface DeletePageAction {
  action: 'deletePage';
  tool: 'delete_page';
  args: DeletePageArgs;
}

export interface AddFlashcardAction {
  action: 'addFlashcard';
  tool: 'add_flashcard';
  args: AddFlashcardArgs;
}

export interface CreateFlashcardDeckAction {
  action: 'createFlashcardDeck';
  tool: 'create_flashcard_deck';
  args: CreateFlashcardDeckArgs;
}

export interface DeleteFlashcardDeckAction {
  action: 'deleteFlashcardDeck';
  tool: 'delete_flashcard_deck';
  args: DeleteFlashcardDeckArgs;
}

export interface CreateQuizAction {
  action: 'createQuiz';
  tool: 'create_quiz';
  args: CreateQuizArgs;
}

export interface DeleteQuizAction {
  action: 'deleteQuiz';
  tool: 'delete_quiz';
  args: DeleteQuizArgs;
}

export interface NavigateAction {
  action: 'navigate';
  tool: 'navigate_to_view';
  args: NavigateArgs;
}

export type ExecutableAgentAction =
  | CreateNotebookAction
  | EditNotebookAction
  | DeleteNotebookAction
  | CreateFolderAction
  | CreatePageAction
  | EditPageAction
  | DeletePageAction
  | AddFlashcardAction
  | CreateFlashcardDeckAction
  | DeleteFlashcardDeckAction
  | CreateQuizAction
  | DeleteQuizAction
  | NavigateAction;

export interface MultiStepAgentPlan {
  actions: ExecutableAgentAction[];
}

export interface StructuredToolOutput {
  id: string;
  tool: AgentToolName;
  action: AgentActionKey;
  riskLevel: AgentActionRisk;
  title: string;
  summary: string;
  args: Record<string, unknown>;
  tempRef?: string;
}

// ---------------------------------------------------------------------------
// Multi-Step Discriminated Union Zod Schemas
// ---------------------------------------------------------------------------

export const executableAgentActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('createNotebook'), args: createNotebookSchema }),
  z.object({ action: z.literal('editNotebook'), args: editNotebookSchema }),
  z.object({ action: z.literal('deleteNotebook'), args: deleteNotebookSchema }),
  z.object({ action: z.literal('createFolder'), args: createFolderSchema }),
  z.object({ action: z.literal('createPage'), args: createPageSchema }),
  z.object({ action: z.literal('editPage'), args: editPageSchema }),
  z.object({ action: z.literal('deletePage'), args: deletePageSchema }),
  z.object({ action: z.literal('addFlashcard'), args: addFlashcardSchema }),
  z.object({ action: z.literal('createFlashcardDeck'), args: createFlashcardDeckSchema }),
  z.object({ action: z.literal('deleteFlashcardDeck'), args: deleteFlashcardDeckSchema }),
  z.object({ action: z.literal('createQuiz'), args: createQuizSchema }),
  z.object({ action: z.literal('deleteQuiz'), args: deleteQuizSchema }),
  z.object({ action: z.literal('navigate'), args: navigateSchema }),
]);

export const multiStepAgentPlanSchema = z.object({
  actions: z.array(executableAgentActionSchema).min(1).max(20),
});

// ---------------------------------------------------------------------------
// Tool Name Mapping & Normalization
// ---------------------------------------------------------------------------

export const ACTION_TO_TOOL_NAME: Record<AgentActionKey, AgentToolName> = {
  createNotebook: 'create_notebook',
  editNotebook: 'update_notebook',
  deleteNotebook: 'delete_notebook',
  createFolder: 'create_folder',
  createPage: 'create_page',
  editPage: 'edit_page',
  deletePage: 'delete_page',
  addFlashcard: 'add_flashcard',
  createFlashcardDeck: 'create_flashcard_deck',
  deleteFlashcardDeck: 'delete_flashcard_deck',
  createQuiz: 'create_quiz',
  deleteQuiz: 'delete_quiz',
  navigate: 'navigate_to_view',
};

export const TOOL_NAME_TO_ACTION: Record<AgentToolName, AgentActionKey> = {
  create_notebook: 'createNotebook',
  update_notebook: 'editNotebook',
  delete_notebook: 'deleteNotebook',
  create_folder: 'createFolder',
  create_page: 'createPage',
  edit_page: 'editPage',
  delete_page: 'deletePage',
  add_flashcard: 'addFlashcard',
  create_flashcard_deck: 'createFlashcardDeck',
  delete_flashcard_deck: 'deleteFlashcardDeck',
  create_quiz: 'createQuiz',
  delete_quiz: 'deleteQuiz',
  navigate_to_view: 'navigate',
};

const TOOL_NAME_ALIASES: Record<string, AgentToolName> = {
  create_notebook: 'create_notebook',
  createNotebook: 'create_notebook',
  update_notebook: 'update_notebook',
  edit_notebook: 'update_notebook',
  editNotebook: 'update_notebook',
  delete_notebook: 'delete_notebook',
  deleteNotebook: 'delete_notebook',
  create_folder: 'create_folder',
  createFolder: 'create_folder',
  create_page: 'create_page',
  createPage: 'create_page',
  edit_page: 'edit_page',
  editPage: 'edit_page',
  delete_page: 'delete_page',
  deletePage: 'delete_page',
  add_flashcard: 'add_flashcard',
  addFlashcard: 'add_flashcard',
  create_flashcard_deck: 'create_flashcard_deck',
  createFlashcardDeck: 'create_flashcard_deck',
  delete_flashcard_deck: 'delete_flashcard_deck',
  deleteFlashcardDeck: 'delete_flashcard_deck',
  create_quiz: 'create_quiz',
  createQuiz: 'create_quiz',
  delete_quiz: 'delete_quiz',
  deleteQuiz: 'delete_quiz',
  navigate_to_view: 'navigate_to_view',
  navigate: 'navigate_to_view',
};

export function normalizeAgentToolName(name: string): AgentToolName | null {
  return TOOL_NAME_ALIASES[name] ?? null;
}

export function validateAgentToolArgs(
  toolOrActionName: string,
  rawArgs: unknown
): { tool: AgentToolName; action: AgentActionKey; data: Record<string, unknown> } | null {
  const tool = normalizeAgentToolName(toolOrActionName);
  if (!tool) return null;

  const safeObj =
    rawArgs && typeof rawArgs === 'object' ? (rawArgs as Record<string, unknown>) : {};
  const action = TOOL_NAME_TO_ACTION[tool];

  switch (tool) {
    case 'create_notebook': {
      const parsed = createNotebookSchema.safeParse(safeObj);
      return parsed.success ? { tool, action, data: parsed.data } : null;
    }
    case 'update_notebook': {
      const parsed = editNotebookSchema.safeParse(safeObj);
      return parsed.success ? { tool, action, data: parsed.data } : null;
    }
    case 'delete_notebook': {
      const parsed = deleteNotebookSchema.safeParse(safeObj);
      return parsed.success ? { tool, action, data: parsed.data } : null;
    }
    case 'create_folder': {
      const parsed = createFolderSchema.safeParse(safeObj);
      return parsed.success ? { tool, action, data: parsed.data } : null;
    }
    case 'create_page': {
      const parsed = createPageSchema.safeParse(safeObj);
      return parsed.success ? { tool, action, data: parsed.data } : null;
    }
    case 'edit_page': {
      const parsed = editPageSchema.safeParse(safeObj);
      return parsed.success ? { tool, action, data: parsed.data } : null;
    }
    case 'delete_page': {
      const parsed = deletePageSchema.safeParse(safeObj);
      return parsed.success ? { tool, action, data: parsed.data } : null;
    }
    case 'add_flashcard': {
      const parsed = addFlashcardSchema.safeParse(safeObj);
      return parsed.success ? { tool, action, data: parsed.data } : null;
    }
    case 'create_flashcard_deck': {
      const parsed = createFlashcardDeckSchema.safeParse(safeObj);
      return parsed.success ? { tool, action, data: parsed.data } : null;
    }
    case 'delete_flashcard_deck': {
      const parsed = deleteFlashcardDeckSchema.safeParse(safeObj);
      return parsed.success ? { tool, action, data: parsed.data } : null;
    }
    case 'create_quiz': {
      const parsed = createQuizSchema.safeParse(safeObj);
      return parsed.success ? { tool, action, data: parsed.data } : null;
    }
    case 'delete_quiz': {
      const parsed = deleteQuizSchema.safeParse(safeObj);
      return parsed.success ? { tool, action, data: parsed.data } : null;
    }
    case 'navigate_to_view': {
      const parsed = navigateSchema.safeParse(safeObj);
      return parsed.success ? { tool, action, data: parsed.data } : null;
    }
  }
}

export function parseMultiStepAgentPlan(rawPlan: unknown): MultiStepAgentPlan | null {
  const parsed = multiStepAgentPlanSchema.safeParse(rawPlan);
  if (!parsed.success) return null;

  const actions: ExecutableAgentAction[] = parsed.data.actions.map((item) => {
    const tool = ACTION_TO_TOOL_NAME[item.action];
    return {
      action: item.action,
      tool,
      args: item.args,
    } as ExecutableAgentAction;
  });

  return { actions };
}

// ---------------------------------------------------------------------------
// Gemini Function Declarations
// ---------------------------------------------------------------------------

export const AGENT_TOOL_DECLARATIONS: FunctionDeclaration[] = [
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
            'Identificador simbólico temporário opcional (ex: "nb_bio") para reutilizar em create_page, create_folder, add_flashcard, create_flashcard_deck ou create_quiz no mesmo turno.',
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
    name: 'add_flashcard',
    description:
      'Adiciona um flashcard individual (frente e verso) a um baralho existente, a um baralho recém-criado ou cria automaticamente um baralho associado a um caderno.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        tempRef: {
          type: Type.STRING,
          description: 'Identificador simbólico temporário opcional deste cartão.',
        },
        deckRef: {
          type: Type.STRING,
          description:
            'ID, título ou tempRef de um baralho de destino. Se omitido, usa ou cria um baralho para o caderno.',
        },
        deckTitle: {
          type: Type.STRING,
          description: 'Título opcional para um novo baralho caso não exista nenhum correspondente.',
        },
        notebookRef: {
          type: Type.STRING,
          description: 'ID ou tempRef opcional do caderno associado.',
        },
        sourcePageRef: {
          type: Type.STRING,
          description: 'ID ou tempRef opcional da página de origem.',
        },
        front: {
          type: Type.STRING,
          description: 'Pergunta ou conceito na frente do flashcard.',
        },
        back: {
          type: Type.STRING,
          description: 'Resposta objetiva no verso do flashcard.',
        },
      },
      required: ['front', 'back'],
    },
  },
  {
    name: 'create_flashcard_deck',
    description:
      'Cria um baralho de flashcards pronto para repetição espaçada (FSRS), opcionalmente ligado a um caderno.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        tempRef: {
          type: Type.STRING,
          description: 'Identificador simbólico temporário opcional deste baralho (ex: "deck_1").',
        },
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
          description: 'Lista de 1 a 15 cartões frente/verso.',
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
        tempRef: {
          type: Type.STRING,
          description: 'Identificador simbólico temporário opcional deste quiz (ex: "quiz_1").',
        },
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
          description: 'Lista de 1 a 15 perguntas variadas.',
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
