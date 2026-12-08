import { z } from 'zod';
import { workspaceManifestSchema } from '@/lib/ai/agent-tools';

export const learningStatusSchema = z.enum([
  'not_started',
  'learning',
  'learned',
  'review',
]);

export const contextModeSchema = z.enum([
  'general',
  'page',
  'notebook',
  'selected_sources',
]);

export const chunkPayloadSchema = z.object({
  id: z.string().min(1).max(160),
  origin_type: z.enum(['page', 'source']),
  origin_id: z.string().min(1).max(160),
  title: z.string().max(240),
  chunk_index: z.number().int().nonnegative().max(5000),
  content: z.string().max(16000),
  embedding: z.array(z.number().finite()).max(3072).nullable().optional(),
  metadata: z
    .object({
      pageNumber: z.number().int().nonnegative().max(10000).optional(),
      section: z.string().max(200).optional(),
      notebookId: z.string().max(160).optional(),
      originTitle: z.string().max(240).optional(),
    })
    .optional(),
});

export const aiChatRequestSchema = z.object({
  message: z.string().trim().min(1, 'A mensagem não pode estar vazia.').max(6000),
  contextMode: contextModeSchema,
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(12000),
      })
    )
    .max(20)
    .default([]),
  contextChunks: z.array(chunkPayloadSchema).max(60).default([]),
  contextSummary: z.string().max(1500).optional(),
  workspaceManifest: workspaceManifestSchema.optional(),
});

export const editorAiActionSchema = z.object({
  action: z.enum([
    'explain',
    'simplify',
    'summarize',
    'examples',
    'questions',
    'improve',
  ]),
  selectedText: z.string().trim().min(1, 'Seleciona texto primeiro.').max(8000),
  pageTitle: z.string().max(200).optional(),
});

export const studyGenerateRequestSchema = z.object({
  kind: z.enum(['flashcards', 'quiz']),
  title: z.string().trim().min(1).max(160),
  sourceText: z.string().trim().min(30, 'Fornece conteúdo suficiente para gerar material de estudo.').max(25000),
  count: z.number().int().min(2).max(12).default(5),
});

export const notebookCreateSchema = z.object({
  title: z.string().trim().min(1, 'O título do caderno é obrigatório.').max(100),
  description: z.string().trim().max(300).default(''),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#2DD4BF'),
});

export const pageCreateSchema = z.object({
  title: z.string().trim().min(1, 'O título da página é obrigatório.').max(140),
  notebook_id: z.string().min(1),
  folder_id: z.string().nullable().default(null),
  parent_page_id: z.string().nullable().default(null),
});

export const ALLOWED_SOURCE_EXTENSIONS = ['pdf', 'txt', 'md'] as const;
export const ALLOWED_SOURCE_MIME_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/x-markdown',
  '',
]);

export const MAX_SOURCE_FILE_BYTES = Number(
  process.env.MAX_SOURCE_FILE_BYTES || 15 * 1024 * 1024
);
