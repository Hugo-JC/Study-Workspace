'use client';

import { create } from 'zustand';
import { createSeedWorkspace } from '@/lib/data/seed';
import {
  buildKnowledgeChunks,
  tiptapJsonToMarkdown,
  tiptapJsonToPlainText,
} from '@/lib/documents/chunking';
import { createInitialFSRSState, reviewCardWithFSRS } from '@/lib/fsrs/adapter';
import { clampStudyDuration } from '@/lib/progress/metrics';
import type {
  ActivityEvent,
  AIMessage,
  AIThread,
  ContextMode,
  Flashcard,
  FlashcardDeck,
  Folder,
  FSRSRatingKey,
  KnowledgeChunk,
  LearningStatus,
  Notebook,
  Page,
  Quiz,
  QuizAnswerRecord,
  QuizAttempt,
  QuizQuestion,
  Source,
  StudySession,
  ThemePreference,
  TipTapNode,
  UserSettings,
  WorkspaceSnapshot,
} from '@/types/workspace';

const STORAGE_KEY = 'study-workspace:state:v1';

interface ActiveTimerState {
  sessionId: string;
  notebookId: string | null;
  pageId: string | null;
  startedAtMs: number;
  accumulatedSeconds: number;
  status: 'active' | 'paused';
}

interface WorkspaceStoreState {
  data: WorkspaceSnapshot;
  hydrated: boolean;
  activeTimer: ActiveTimerState | null;
  hydrate: () => void;
  setLastVisitedPage: (pageId: string) => void;

  // Notebooks & Folders
  createNotebook: (input: {
    title: string;
    description?: string;
    color?: string;
    icon?: string;
    cover?: string | null;
  }) => Notebook;
  updateNotebook: (
    id: string,
    patch: Partial<
      Pick<
        Notebook,
        'title' | 'description' | 'color' | 'icon' | 'cover' | 'is_favorite' | 'archived_at'
      >
    >
  ) => void;
  deleteNotebook: (id: string) => void;
  createFolder: (input: { notebookId: string; name: string; parentFolderId?: string | null }) => Folder;
  deleteFolder: (id: string) => void;

  // Pages
  createPage: (input: {
    notebookId: string;
    folderId?: string | null;
    parentPageId?: string | null;
    title: string;
    icon?: string | null;
    cover?: string | null;
    initialJson?: TipTapNode;
    tags?: string[];
  }) => Page;
  savePageContent: (input: {
    pageId: string;
    title?: string;
    content_json?: TipTapNode;
    expectedVersion?: number;
  }) => { ok: true; page: Page } | { ok: false; conflict: boolean };
  updatePageMeta: (
    pageId: string,
    patch: Partial<
      Pick<
        Page,
        | 'learning_status'
        | 'tags'
        | 'is_favorite'
        | 'folder_id'
        | 'icon'
        | 'cover'
        | 'font_style'
        | 'reading_width'
      >
    >
  ) => void;
  deletePage: (pageId: string) => void;

  // Sources
  addProcessedSource: (input: {
    id?: string;
    title: string;
    sourceType: Source['source_type'];
    mimeType: string;
    sizeBytes: number;
    extractedText: string;
    pageCount: number | null;
    chunks: KnowledgeChunk[];
    notebookIds?: string[];
  }) => Source;
  addFailedSource: (input: {
    title: string;
    sourceType: Source['source_type'];
    mimeType: string;
    sizeBytes: number;
    status: Source['processing_status'];
    error: string;
  }) => Source;
  toggleSourceNotebook: (sourceId: string, notebookId: string) => void;
  toggleSourceAiEnabled: (sourceId: string) => void;
  deleteSource: (sourceId: string) => void;

  // AI Assistant
  createThread: (input: {
    title: string;
    contextMode: ContextMode;
    contextRefs?: AIThread['context_refs'];
  }) => AIThread;
  updateThreadContext: (
    threadId: string,
    contextMode: ContextMode,
    contextRefs: AIThread['context_refs']
  ) => void;
  appendMessage: (msg: Omit<AIMessage, 'id' | 'created_at'> & { id?: string }) => AIMessage;
  updateMessage: (id: string, patch: Partial<AIMessage>) => void;
  deleteThread: (id: string) => void;

  // Flashcards & FSRS
  createDeck: (input: { title: string; description?: string; notebookId?: string | null }) => FlashcardDeck;
  deleteDeck: (id: string) => void;
  addFlashcard: (input: {
    deckId: string;
    front: string;
    back: string;
    sourcePageId?: string | null;
  }) => Flashcard;
  updateFlashcard: (id: string, patch: Partial<Pick<Flashcard, 'front' | 'back' | 'archived'>>) => void;
  deleteFlashcard: (id: string) => void;
  reviewFlashcard: (cardId: string, rating: FSRSRatingKey) => void;

  // Quizzes
  createQuiz: (input: {
    title: string;
    notebookId?: string | null;
    sourceRefs?: Quiz['source_refs'];
    questions: Array<Omit<QuizQuestion, 'id' | 'quiz_id' | 'sort_order'>>;
  }) => Quiz;
  deleteQuiz: (id: string) => void;
  submitQuizAttempt: (input: {
    quizId: string;
    answers: QuizAnswerRecord[];
    score: number;
    startedAt: string;
  }) => QuizAttempt;

  // Study sessions
  startStudySession: (input?: { notebookId?: string | null; pageId?: string | null }) => void;
  pauseStudySession: () => void;
  resumeStudySession: () => void;
  finishStudySession: () => StudySession | null;

  // Settings & Data Management
  updateProfile: (displayName: string) => void;
  syncProfile: (patch: { display_name?: string; email?: string }) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  setTheme: (theme: ThemePreference) => void;
  exportAllJson: () => string;
  exportAllNotesMarkdown: () => string;
  resetWorkspace: () => void;
}

function persistSnapshot(data: WorkspaceSnapshot) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota warnings silently
  }
}

function makeEvent(
  workspaceId: string,
  event_type: ActivityEvent['event_type'],
  entity_type: string,
  entity_id: string,
  title: string,
  metadata: ActivityEvent['metadata'] = {}
): ActivityEvent {
  return {
    id: `ev-${crypto.randomUUID()}`,
    workspace_id: workspaceId,
    event_type,
    entity_type,
    entity_id,
    title,
    metadata,
    created_at: new Date().toISOString(),
  };
}

export const useWorkspaceStore = create<WorkspaceStoreState>((set, get) => ({
  data: createSeedWorkspace(),
  hydrated: false,
  activeTimer: null,

  hydrate: () => {
    if (typeof window === 'undefined') return;
    if (get().hydrated) return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WorkspaceSnapshot;
        if (parsed && parsed.workspace && Array.isArray(parsed.notebooks)) {
          set({ data: parsed, hydrated: true });
          return;
        }
      }
    } catch {
      // Fallback to seed on malformed storage
    }
    const seed = createSeedWorkspace();
    persistSnapshot(seed);
    set({ data: seed, hydrated: true });
  },

  setLastVisitedPage: (pageId) => {
    if (!get().hydrated) {
      get().hydrate();
    }
    set((state) => {
      if (state.data.lastVisitedPageId === pageId) return state;
      const next = { ...state.data, lastVisitedPageId: pageId };
      persistSnapshot(next);
      return { data: next };
    });
  },

  createNotebook: ({
    title,
    description = '',
    color = '#2DD4BF',
    icon = 'BookOpen',
    cover = null,
  }) => {
    const now = new Date().toISOString();
    const state = get();
    const nb: Notebook = {
      id: `nb-${crypto.randomUUID()}`,
      workspace_id: state.data.workspace.id,
      title: title.trim(),
      description: description.trim(),
      icon: icon || 'BookOpen',
      color,
      cover,
      is_favorite: false,
      archived_at: null,
      created_at: now,
      updated_at: now,
    };
    const next: WorkspaceSnapshot = {
      ...state.data,
      notebooks: [nb, ...state.data.notebooks],
    };
    persistSnapshot(next);
    set({ data: next });
    return nb;
  },

  updateNotebook: (id, patch) => {
    set((state) => {
      const now = new Date().toISOString();
      const notebooks = state.data.notebooks.map((nb) =>
        nb.id === id ? { ...nb, ...patch, updated_at: now } : nb
      );
      const next = { ...state.data, notebooks };
      persistSnapshot(next);
      return { data: next };
    });
  },

  deleteNotebook: (id) => {
    set((state) => {
      const removedPageIds = new Set(
        state.data.pages.filter((p) => p.notebook_id === id).map((p) => p.id)
      );
      const next: WorkspaceSnapshot = {
        ...state.data,
        notebooks: state.data.notebooks.filter((n) => n.id !== id),
        folders: state.data.folders.filter((f) => f.notebook_id !== id),
        pages: state.data.pages.filter((p) => p.notebook_id !== id),
        chunks: state.data.chunks.filter((c) => !removedPageIds.has(c.origin_id)),
        sources: state.data.sources.map((s) => ({
          ...s,
          notebook_ids: s.notebook_ids.filter((nid) => nid !== id),
        })),
        lastVisitedPageId:
          state.data.lastVisitedPageId && removedPageIds.has(state.data.lastVisitedPageId)
            ? null
            : state.data.lastVisitedPageId,
      };
      persistSnapshot(next);
      return { data: next };
    });
  },

  createFolder: ({ notebookId, name, parentFolderId = null }) => {
    const now = new Date().toISOString();
    const state = get();
    const folder: Folder = {
      id: `fld-${crypto.randomUUID()}`,
      notebook_id: notebookId,
      parent_folder_id: parentFolderId,
      name: name.trim(),
      sort_order: state.data.folders.filter((f) => f.notebook_id === notebookId).length,
      created_at: now,
      updated_at: now,
    };
    const next = {
      ...state.data,
      folders: [...state.data.folders, folder],
    };
    persistSnapshot(next);
    set({ data: next });
    return folder;
  },

  deleteFolder: (id) => {
    set((state) => {
      const next: WorkspaceSnapshot = {
        ...state.data,
        folders: state.data.folders.filter((f) => f.id !== id),
        pages: state.data.pages.map((p) =>
          p.folder_id === id ? { ...p, folder_id: null } : p
        ),
      };
      persistSnapshot(next);
      return { data: next };
    });
  },

  createPage: ({
    notebookId,
    folderId = null,
    parentPageId = null,
    title,
    icon = null,
    cover = null,
    initialJson,
    tags = [],
  }) => {
    const now = new Date().toISOString();
    const state = get();
    const content_json: TipTapNode = initialJson || {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: title.trim() }] },
        { type: 'paragraph', content: [] },
      ],
    };
    const content_text = tiptapJsonToPlainText(content_json);
    const page: Page = {
      id: `page-${crypto.randomUUID()}`,
      notebook_id: notebookId,
      folder_id: folderId,
      parent_page_id: parentPageId,
      title: title.trim(),
      icon,
      cover,
      font_style: 'sans',
      reading_width: 'comfortable',
      content_json,
      content_text,
      learning_status: 'not_started',
      tags,
      is_favorite: false,
      sort_order: state.data.pages.filter((p) => p.notebook_id === notebookId).length,
      version: 1,
      created_at: now,
      updated_at: now,
    };

    const newChunks = buildKnowledgeChunks({
      workspaceId: state.data.workspace.id,
      originType: 'page',
      originId: page.id,
      title: page.title,
      text: page.content_text,
      notebookId,
    });

    const ev = makeEvent(
      state.data.workspace.id,
      'page_created',
      'page',
      page.id,
      page.title,
      { notebookId }
    );

    const next: WorkspaceSnapshot = {
      ...state.data,
      pages: [page, ...state.data.pages],
      chunks: [...state.data.chunks, ...newChunks],
      activityEvents: [ev, ...state.data.activityEvents].slice(0, 150),
      lastVisitedPageId: page.id,
    };
    persistSnapshot(next);
    set({ data: next });
    return page;
  },

  savePageContent: ({ pageId, title, content_json, expectedVersion }) => {
    const state = get();
    const existing = state.data.pages.find((p) => p.id === pageId);
    if (!existing) {
      return { ok: false, conflict: false };
    }
    if (expectedVersion !== undefined && existing.version > expectedVersion) {
      return { ok: false, conflict: true };
    }

    const now = new Date().toISOString();
    const nextJson = content_json ?? existing.content_json;
    const nextTitle = title !== undefined ? title.trim() || 'Sem título' : existing.title;
    const nextText = tiptapJsonToPlainText(nextJson);

    const updated: Page = {
      ...existing,
      title: nextTitle,
      content_json: nextJson,
      content_text: nextText,
      version: existing.version + 1,
      updated_at: now,
    };

    const refreshedChunks = buildKnowledgeChunks({
      workspaceId: state.data.workspace.id,
      originType: 'page',
      originId: updated.id,
      title: updated.title,
      text: updated.content_text,
      notebookId: updated.notebook_id,
    });

    const otherChunks = state.data.chunks.filter(
      (c) => !(c.origin_type === 'page' && c.origin_id === updated.id)
    );

    // Avoid spamming activity events on every autosave within 5 min for same page
    const recentSamePageEvent = state.data.activityEvents.find(
      (e) =>
        e.event_type === 'page_updated' &&
        e.entity_id === updated.id &&
        Date.now() - new Date(e.created_at).getTime() < 5 * 60 * 1000
    );

    const activityEvents = recentSamePageEvent
      ? state.data.activityEvents
      : [
          makeEvent(
            state.data.workspace.id,
            'page_updated',
            'page',
            updated.id,
            updated.title
          ),
          ...state.data.activityEvents,
        ].slice(0, 150);

    const next: WorkspaceSnapshot = {
      ...state.data,
      pages: state.data.pages.map((p) => (p.id === pageId ? updated : p)),
      chunks: [...otherChunks, ...refreshedChunks],
      activityEvents,
    };
    persistSnapshot(next);
    set({ data: next });
    return { ok: true, page: updated };
  },

  updatePageMeta: (pageId, patch) => {
    set((state) => {
      const now = new Date().toISOString();
      let statusChangedTo: LearningStatus | null = null;
      let targetTitle = '';
      const pages = state.data.pages.map((p) => {
        if (p.id !== pageId) return p;
        if (patch.learning_status && patch.learning_status !== p.learning_status) {
          statusChangedTo = patch.learning_status;
          targetTitle = p.title;
        }
        return { ...p, ...patch, updated_at: now };
      });
      const activityEvents = statusChangedTo
        ? [
            makeEvent(
              state.data.workspace.id,
              'page_status_changed',
              'page',
              pageId,
              targetTitle,
              { status: statusChangedTo }
            ),
            ...state.data.activityEvents,
          ].slice(0, 150)
        : state.data.activityEvents;

      const next = { ...state.data, pages, activityEvents };
      persistSnapshot(next);
      return { data: next };
    });
  },

  deletePage: (pageId) => {
    set((state) => {
      const toRemove = new Set<string>([pageId]);
      // Include subpages
      let added = true;
      while (added) {
        added = false;
        for (const p of state.data.pages) {
          if (p.parent_page_id && toRemove.has(p.parent_page_id) && !toRemove.has(p.id)) {
            toRemove.add(p.id);
            added = true;
          }
        }
      }
      const next: WorkspaceSnapshot = {
        ...state.data,
        pages: state.data.pages.filter((p) => !toRemove.has(p.id)),
        chunks: state.data.chunks.filter((c) => !toRemove.has(c.origin_id)),
        lastVisitedPageId:
          state.data.lastVisitedPageId && toRemove.has(state.data.lastVisitedPageId)
            ? null
            : state.data.lastVisitedPageId,
      };
      persistSnapshot(next);
      return { data: next };
    });
  },

  addProcessedSource: (input) => {
    const now = new Date().toISOString();
    const state = get();
    const id = input.id || `src-${crypto.randomUUID()}`;
    const source: Source = {
      id,
      workspace_id: state.data.workspace.id,
      title: input.title,
      source_type: input.sourceType,
      storage_path: `${state.data.profile.id}/${id}/${input.title}`,
      mime_type: input.mimeType,
      size_bytes: input.sizeBytes,
      processing_status: 'ready',
      processing_error: null,
      extracted_text: input.extractedText,
      page_count: input.pageCount,
      ai_enabled: true,
      notebook_ids: input.notebookIds ?? [],
      created_at: now,
      updated_at: now,
    };

    const ev = makeEvent(
      state.data.workspace.id,
      'source_uploaded',
      'source',
      id,
      source.title,
      { type: source.source_type }
    );

    const cleanedChunks = state.data.chunks.filter(
      (c) => !(c.origin_type === 'source' && c.origin_id === id)
    );

    const next: WorkspaceSnapshot = {
      ...state.data,
      sources: [source, ...state.data.sources.filter((s) => s.id !== id)],
      chunks: [...cleanedChunks, ...input.chunks],
      activityEvents: [ev, ...state.data.activityEvents].slice(0, 150),
    };
    persistSnapshot(next);
    set({ data: next });
    return source;
  },

  addFailedSource: (input) => {
    const now = new Date().toISOString();
    const state = get();
    const id = `src-${crypto.randomUUID()}`;
    const source: Source = {
      id,
      workspace_id: state.data.workspace.id,
      title: input.title,
      source_type: input.sourceType,
      storage_path: `${state.data.profile.id}/${id}/${input.title}`,
      mime_type: input.mimeType,
      size_bytes: input.sizeBytes,
      processing_status: input.status,
      processing_error: input.error,
      extracted_text: '',
      page_count: null,
      ai_enabled: false,
      notebook_ids: [],
      created_at: now,
      updated_at: now,
    };
    const next = { ...state.data, sources: [source, ...state.data.sources] };
    persistSnapshot(next);
    set({ data: next });
    return source;
  },

  toggleSourceNotebook: (sourceId, notebookId) => {
    set((state) => {
      const now = new Date().toISOString();
      const sources = state.data.sources.map((s) => {
        if (s.id !== sourceId) return s;
        const exists = s.notebook_ids.includes(notebookId);
        const notebook_ids = exists
          ? s.notebook_ids.filter((id) => id !== notebookId)
          : [...s.notebook_ids, notebookId];
        return { ...s, notebook_ids, updated_at: now };
      });
      const next = { ...state.data, sources };
      persistSnapshot(next);
      return { data: next };
    });
  },

  toggleSourceAiEnabled: (sourceId) => {
    set((state) => {
      const sources = state.data.sources.map((s) =>
        s.id === sourceId ? { ...s, ai_enabled: !s.ai_enabled } : s
      );
      const next = { ...state.data, sources };
      persistSnapshot(next);
      return { data: next };
    });
  },

  deleteSource: (sourceId) => {
    set((state) => {
      const next: WorkspaceSnapshot = {
        ...state.data,
        sources: state.data.sources.filter((s) => s.id !== sourceId),
        chunks: state.data.chunks.filter(
          (c) => !(c.origin_type === 'source' && c.origin_id === sourceId)
        ),
      };
      persistSnapshot(next);
      return { data: next };
    });
  },

  createThread: ({ title, contextMode, contextRefs = {} }) => {
    const now = new Date().toISOString();
    const state = get();
    const thread: AIThread = {
      id: `thread-${crypto.randomUUID()}`,
      workspace_id: state.data.workspace.id,
      title: title.trim() || 'Nova conversa',
      context_mode: contextMode,
      context_refs: contextRefs,
      created_at: now,
      updated_at: now,
    };
    const next = {
      ...state.data,
      threads: [thread, ...state.data.threads],
    };
    persistSnapshot(next);
    set({ data: next });
    return thread;
  },

  updateThreadContext: (threadId, contextMode, contextRefs) => {
    set((state) => {
      const now = new Date().toISOString();
      const threads = state.data.threads.map((t) =>
        t.id === threadId
          ? { ...t, context_mode: contextMode, context_refs: contextRefs, updated_at: now }
          : t
      );
      const next = { ...state.data, threads };
      persistSnapshot(next);
      return { data: next };
    });
  },

  appendMessage: (msg) => {
    const now = new Date().toISOString();
    const full: AIMessage = {
      ...msg,
      id: msg.id || `msg-${crypto.randomUUID()}`,
      created_at: now,
    };
    set((state) => {
      const threads = state.data.threads.map((t) =>
        t.id === msg.thread_id ? { ...t, updated_at: now } : t
      );
      const next = {
        ...state.data,
        threads,
        messages: [...state.data.messages, full],
      };
      persistSnapshot(next);
      return { data: next };
    });
    return full;
  },

  updateMessage: (id, patch) => {
    set((state) => {
      const messages = state.data.messages.map((m) =>
        m.id === id ? { ...m, ...patch } : m
      );
      const next = { ...state.data, messages };
      persistSnapshot(next);
      return { data: next };
    });
  },

  deleteThread: (id) => {
    set((state) => {
      const next = {
        ...state.data,
        threads: state.data.threads.filter((t) => t.id !== id),
        messages: state.data.messages.filter((m) => m.thread_id !== id),
      };
      persistSnapshot(next);
      return { data: next };
    });
  },

  createDeck: ({ title, description = '', notebookId = null }) => {
    const now = new Date().toISOString();
    const state = get();
    const deck: FlashcardDeck = {
      id: `deck-${crypto.randomUUID()}`,
      workspace_id: state.data.workspace.id,
      notebook_id: notebookId,
      title: title.trim(),
      description: description.trim(),
      created_at: now,
      updated_at: now,
    };
    const next = {
      ...state.data,
      decks: [deck, ...state.data.decks],
    };
    persistSnapshot(next);
    set({ data: next });
    return deck;
  },

  deleteDeck: (id) => {
    set((state) => {
      const next: WorkspaceSnapshot = {
        ...state.data,
        decks: state.data.decks.filter((d) => d.id !== id),
        flashcards: state.data.flashcards.filter((c) => c.deck_id !== id),
      };
      persistSnapshot(next);
      return { data: next };
    });
  },

  addFlashcard: ({ deckId, front, back, sourcePageId = null }) => {
    const now = new Date();
    const nowIso = now.toISOString();
    const fsrs_state = createInitialFSRSState(now);
    const card: Flashcard = {
      id: `fc-${crypto.randomUUID()}`,
      deck_id: deckId,
      front: front.trim(),
      back: back.trim(),
      source_page_id: sourcePageId,
      fsrs_state,
      due_at: fsrs_state.due,
      archived: false,
      created_at: nowIso,
      updated_at: nowIso,
    };
    set((state) => {
      const next = {
        ...state.data,
        flashcards: [...state.data.flashcards, card],
      };
      persistSnapshot(next);
      return { data: next };
    });
    return card;
  },

  updateFlashcard: (id, patch) => {
    set((state) => {
      const now = new Date().toISOString();
      const flashcards = state.data.flashcards.map((c) =>
        c.id === id ? { ...c, ...patch, updated_at: now } : c
      );
      const next = { ...state.data, flashcards };
      persistSnapshot(next);
      return { data: next };
    });
  },

  deleteFlashcard: (id) => {
    set((state) => {
      const next = {
        ...state.data,
        flashcards: state.data.flashcards.filter((c) => c.id !== id),
      };
      persistSnapshot(next);
      return { data: next };
    });
  },

  reviewFlashcard: (cardId, rating) => {
    set((state) => {
      const card = state.data.flashcards.find((c) => c.id === cardId);
      if (!card) return state;

      const now = new Date();
      const nowIso = now.toISOString();
      const outcome = reviewCardWithFSRS(card.fsrs_state, rating, now);

      const updatedCard: Flashcard = {
        ...card,
        fsrs_state: outcome.nextState,
        due_at: outcome.dueAt,
        updated_at: nowIso,
      };

      const log = {
        id: `rev-${crypto.randomUUID()}`,
        flashcard_id: card.id,
        rating,
        reviewed_at: nowIso,
        elapsed_days: outcome.elapsedDays,
        scheduled_days: outcome.scheduledDays,
      };

      const ev = makeEvent(
        state.data.workspace.id,
        'flashcard_reviewed',
        'flashcard',
        card.id,
        card.front.slice(0, 80),
        { rating, scheduled_days: outcome.scheduledDays }
      );

      const next: WorkspaceSnapshot = {
        ...state.data,
        flashcards: state.data.flashcards.map((c) =>
          c.id === cardId ? updatedCard : c
        ),
        reviewLogs: [log, ...state.data.reviewLogs],
        activityEvents: [ev, ...state.data.activityEvents].slice(0, 150),
      };
      persistSnapshot(next);
      return { data: next };
    });
  },

  createQuiz: ({ title, notebookId = null, sourceRefs = [], questions }) => {
    const now = new Date().toISOString();
    const state = get();
    const quizId = `quiz-${crypto.randomUUID()}`;
    const quiz: Quiz = {
      id: quizId,
      workspace_id: state.data.workspace.id,
      notebook_id: notebookId,
      title: title.trim(),
      source_refs: sourceRefs,
      created_at: now,
      updated_at: now,
    };
    const createdQuestions: QuizQuestion[] = questions.map((q, index) => ({
      ...q,
      id: `qq-${crypto.randomUUID()}`,
      quiz_id: quizId,
      sort_order: index,
    }));

    const next = {
      ...state.data,
      quizzes: [quiz, ...state.data.quizzes],
      quizQuestions: [...state.data.quizQuestions, ...createdQuestions],
    };
    persistSnapshot(next);
    set({ data: next });
    return quiz;
  },

  deleteQuiz: (id) => {
    set((state) => {
      const next = {
        ...state.data,
        quizzes: state.data.quizzes.filter((q) => q.id !== id),
        quizQuestions: state.data.quizQuestions.filter((qq) => qq.quiz_id !== id),
        quizAttempts: state.data.quizAttempts.filter((a) => a.quiz_id !== id),
      };
      persistSnapshot(next);
      return { data: next };
    });
  },

  submitQuizAttempt: ({ quizId, answers, score, startedAt }) => {
    const nowIso = new Date().toISOString();
    const state = get();
    const quiz = state.data.quizzes.find((q) => q.id === quizId);
    const attempt: QuizAttempt = {
      id: `qa-${crypto.randomUUID()}`,
      quiz_id: quizId,
      score,
      answers,
      started_at: startedAt,
      completed_at: nowIso,
    };
    const ev = makeEvent(
      state.data.workspace.id,
      'quiz_completed',
      'quiz',
      quizId,
      quiz?.title || 'Quiz concluído',
      { score }
    );
    const next: WorkspaceSnapshot = {
      ...state.data,
      quizAttempts: [attempt, ...state.data.quizAttempts],
      activityEvents: [ev, ...state.data.activityEvents].slice(0, 150),
    };
    persistSnapshot(next);
    set({ data: next });
    return attempt;
  },

  startStudySession: (input) => {
    const existing = get().activeTimer;
    if (existing) return;
    set({
      activeTimer: {
        sessionId: `sess-${crypto.randomUUID()}`,
        notebookId: input?.notebookId ?? null,
        pageId: input?.pageId ?? null,
        startedAtMs: Date.now(),
        accumulatedSeconds: 0,
        status: 'active',
      },
    });
  },

  pauseStudySession: () => {
    const timer = get().activeTimer;
    if (!timer || timer.status === 'paused') return;
    const elapsed = Math.floor((Date.now() - timer.startedAtMs) / 1000);
    set({
      activeTimer: {
        ...timer,
        accumulatedSeconds: timer.accumulatedSeconds + Math.max(0, elapsed),
        status: 'paused',
      },
    });
  },

  resumeStudySession: () => {
    const timer = get().activeTimer;
    if (!timer || timer.status === 'active') return;
    set({
      activeTimer: {
        ...timer,
        startedAtMs: Date.now(),
        status: 'active',
      },
    });
  },

  finishStudySession: () => {
    const timer = get().activeTimer;
    if (!timer) return null;
    const finalElapsed =
      timer.status === 'active'
        ? timer.accumulatedSeconds + Math.floor((Date.now() - timer.startedAtMs) / 1000)
        : timer.accumulatedSeconds;
    const duration = clampStudyDuration(finalElapsed);
    const nowIso = new Date().toISOString();
    const state = get();
    const nb = state.data.notebooks.find((n) => n.id === timer.notebookId);

    const session: StudySession = {
      id: timer.sessionId,
      workspace_id: state.data.workspace.id,
      notebook_id: timer.notebookId,
      page_id: timer.pageId,
      started_at: new Date(Date.now() - duration * 1000).toISOString(),
      ended_at: nowIso,
      duration_seconds: duration,
      status: 'completed',
    };

    const ev = makeEvent(
      state.data.workspace.id,
      'study_session_completed',
      'study_session',
      session.id,
      nb ? `Sessão em ${nb.title}` : 'Sessão de estudo livre',
      { seconds: duration, minutes: Math.max(1, Math.round(duration / 60)) }
    );

    const next: WorkspaceSnapshot = {
      ...state.data,
      studySessions: [session, ...state.data.studySessions],
      activityEvents: [ev, ...state.data.activityEvents].slice(0, 150),
    };
    persistSnapshot(next);
    set({ data: next, activeTimer: null });
    return session;
  },

  updateProfile: (displayName) => {
    set((state) => {
      const next = {
        ...state.data,
        profile: {
          ...state.data.profile,
          display_name: displayName.trim() || 'Estudante',
        },
      };
      persistSnapshot(next);
      return { data: next };
    });
  },

  syncProfile: (patch) => {
    set((state) => {
      const display_name = patch.display_name?.trim() || state.data.profile.display_name;
      const email = patch.email?.trim() ?? state.data.profile.email;
      if (display_name === state.data.profile.display_name && email === state.data.profile.email) return state;
      const next = { ...state.data, profile: { ...state.data.profile, display_name, email } };
      persistSnapshot(next);
      return { data: next };
    });
  },

  updateSettings: (patch) => {
    set((state) => {
      const next = {
        ...state.data,
        settings: { ...state.data.settings, ...patch },
      };
      persistSnapshot(next);
      return { data: next };
    });
  },

  setTheme: (theme) => {
    get().updateSettings({ theme });
  },

  exportAllJson: () => {
    return JSON.stringify(get().data, null, 2);
  },

  exportAllNotesMarkdown: () => {
    const state = get().data;
    return state.pages
      .map((page) => {
        const nb = state.notebooks.find((n) => n.id === page.notebook_id);
        const md = tiptapJsonToMarkdown(page.content_json);
        return `<!-- Caderno: ${nb?.title || 'Sem caderno'} | Estado: ${page.learning_status} -->\n\n${md}`;
      })
      .join('\n\n---\n\n');
  },

  resetWorkspace: () => {
    const fresh = createSeedWorkspace();
    persistSnapshot(fresh);
    set({ data: fresh, activeTimer: null });
  },
}));
