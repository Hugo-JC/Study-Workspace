export type LearningStatus = 'not_started' | 'learning' | 'learned' | 'review';

export type SourceType = 'pdf' | 'txt' | 'md' | 'docx';

export type SourceProcessingStatus =
  | 'uploading'
  | 'queued'
  | 'processing'
  | 'ready'
  | 'failed'
  | 'unsupported';

export type ContextMode = 'general' | 'page' | 'notebook' | 'selected_sources';

export type FSRSRatingKey = 'again' | 'hard' | 'good' | 'easy';

export type QuizQuestionType = 'multiple_choice' | 'true_false' | 'short_answer';

export type ThemePreference = 'system' | 'dark' | 'light';

export interface Profile {
  id: string;
  display_name: string;
  email: string;
  locale: 'pt' | 'en';
  created_at: string;
}

export interface Workspace {
  id: string;
  owner_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface Notebook {
  id: string;
  workspace_id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  cover?: string | null;
  is_favorite: boolean;
  lock_enabled?: boolean;
  lock_hash?: string | null;
  lock_salt?: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Folder {
  id: string;
  notebook_id: string;
  parent_folder_id: string | null;
  name: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface TipTapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  text?: string;
}

export type PageFontStyle = 'sans' | 'serif' | 'mono';
export type PageReadingWidth = 'comfortable' | 'wide';

export interface PageSnapshot {
  id: string;
  saved_at: string;
  title: string;
  content_json: TipTapNode;
  word_count: number;
}

export interface Page {
  id: string;
  notebook_id: string;
  folder_id: string | null;
  parent_page_id: string | null;
  title: string;
  icon?: string | null;
  cover?: string | null;
  font_style?: PageFontStyle;
  reading_width?: PageReadingWidth;
  content_json: TipTapNode;
  content_text: string;
  learning_status: LearningStatus;
  tags: string[];
  is_favorite: boolean;
  sort_order: number;
  version: number;
  history?: PageSnapshot[];
  created_at: string;
  updated_at: string;
}

export type QuickNoteColor =
  | 'default'
  | 'teal'
  | 'amber'
  | 'sky'
  | 'rose'
  | 'violet';

export interface QuickNote {
  id: string;
  workspace_id: string;
  linked_page_id?: string | null;
  title: string;
  content_json: TipTapNode;
  content_text: string;
  color: QuickNoteColor;
  pinned: boolean;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface Source {
  id: string;
  workspace_id: string;
  title: string;
  source_type: SourceType;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  processing_status: SourceProcessingStatus;
  processing_error: string | null;
  extracted_text: string;
  page_count: number | null;
  ai_enabled: boolean;
  notebook_ids: string[];
  reading_progress?: number;
  bookmarked_excerpt?: string | null;
  last_read_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeChunk {
  id: string;
  workspace_id: string;
  origin_type: 'page' | 'source';
  origin_id: string;
  title: string;
  chunk_index: number;
  content: string;
  embedding?: number[] | null;
  embedding_model: string;
  embedding_dimensions: number;
  metadata: {
    pageNumber?: number;
    section?: string;
    notebookId?: string;
    originTitle?: string;
  };
  created_at: string;
}

export interface AICitation {
  id: string;
  origin_type: 'page' | 'source';
  origin_id: string;
  title: string;
  snippet: string;
  pageNumber?: number;
  score?: number;
}

export interface AIDraftPayload {
  kind: 'flashcards' | 'quiz' | 'note';
  title: string;
  saved?: boolean;
  flashcards?: Array<{ front: string; back: string }>;
  quizQuestions?: Array<{
    question_type: QuizQuestionType;
    prompt: string;
    options: string[];
    answer_key: string;
    explanation: string;
  }>;
  noteMarkdown?: string;
}

export type AgentToolName =
  | 'create_notebook'
  | 'update_notebook'
  | 'delete_notebook'
  | 'create_folder'
  | 'create_page'
  | 'edit_page'
  | 'delete_page'
  | 'add_flashcard'
  | 'create_flashcard_deck'
  | 'delete_flashcard_deck'
  | 'create_quiz'
  | 'delete_quiz'
  | 'navigate_to_view';

export type AgentActionRisk = 'create' | 'navigate' | 'mutate';

export type AgentActionStatus =
  | 'executed'
  | 'pending_confirmation'
  | 'confirmed'
  | 'cancelled'
  | 'undone'
  | 'failed';

export interface AgentActionNavigation {
  href: string;
  label: string;
  entityType:
    | 'notebook'
    | 'page'
    | 'deck'
    | 'quiz'
    | 'study'
    | 'home'
    | 'notebooks'
    | 'library'
    | 'progress'
    | 'settings';
}

export interface AgentActionRecord {
  id: string;
  tool: AgentToolName;
  riskLevel: AgentActionRisk;
  status: AgentActionStatus;
  title: string;
  summary: string;
  args: Record<string, unknown>;
  tempRef?: string;
  createdEntityId?: string;
  undoPayload?: Record<string, unknown>;
  navigation?: AgentActionNavigation;
  error?: string;
}

export interface AIMessage {
  id: string;
  thread_id: string;
  role: 'user' | 'assistant';
  content: string;
  citations: AICitation[];
  knowledge_basis?: 'general' | 'sources' | 'mixed';
  model?: string;
  feedback?: 'up' | 'down' | null;
  draft?: AIDraftPayload | null;
  actions?: AgentActionRecord[];
  error?: string | null;
  created_at: string;
}

export interface AIThread {
  id: string;
  workspace_id: string;
  title: string;
  context_mode: ContextMode;
  context_refs: {
    pageId?: string;
    notebookId?: string;
    sourceIds?: string[];
    pageIds?: string[];
  };
  created_at: string;
  updated_at: string;
}

export interface SerializedFSRSState {
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  state: number;
  last_review?: string;
  learning_steps?: number;
}

export interface FlashcardDeck {
  id: string;
  workspace_id: string;
  notebook_id: string | null;
  title: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface Flashcard {
  id: string;
  deck_id: string;
  front: string;
  back: string;
  source_page_id: string | null;
  fsrs_state: SerializedFSRSState;
  due_at: string;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReviewLog {
  id: string;
  flashcard_id: string;
  rating: FSRSRatingKey;
  reviewed_at: string;
  elapsed_days: number;
  scheduled_days: number;
}

export interface QuizQuestion {
  id: string;
  quiz_id: string;
  question_type: QuizQuestionType;
  prompt: string;
  options: string[];
  answer_key: string;
  explanation: string;
  sort_order: number;
}

export interface Quiz {
  id: string;
  workspace_id: string;
  notebook_id: string | null;
  title: string;
  source_refs: Array<{ type: 'page' | 'source'; id: string; title: string }>;
  created_at: string;
  updated_at: string;
}

export interface QuizAnswerRecord {
  question_id: string;
  answer: string;
  is_correct: boolean;
  feedback: string;
}

export interface QuizAttempt {
  id: string;
  quiz_id: string;
  score: number;
  answers: QuizAnswerRecord[];
  started_at: string;
  completed_at: string;
}

export interface StudySession {
  id: string;
  workspace_id: string;
  notebook_id: string | null;
  page_id: string | null;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number;
  status: 'active' | 'paused' | 'completed' | 'abandoned';
}

export type ActivityEventType =
  | 'page_created'
  | 'page_updated'
  | 'page_status_changed'
  | 'note_created'
  | 'note_updated'
  | 'source_uploaded'
  | 'source_read'
  | 'flashcard_reviewed'
  | 'quiz_completed'
  | 'study_session_completed';

export interface ActivityEvent {
  id: string;
  workspace_id: string;
  event_type: ActivityEventType;
  entity_type: string;
  entity_id: string;
  title: string;
  metadata: Record<string, string | number | boolean>;
  created_at: string;
}

export type DictationLang = 'pt-PT' | 'pt-BR' | 'en-US';

export interface UserSettings {
  theme: ThemePreference;
  locale: 'pt' | 'en';
  confirmAIDrafts: boolean;
  defaultContextMode: ContextMode;
  dailyReviewGoal: number;
  dictationLang?: DictationLang;
  dictationAutoCorrect?: boolean;
}

export interface WorkspaceSnapshot {
  profile: Profile;
  workspace: Workspace;
  notebooks: Notebook[];
  folders: Folder[];
  pages: Page[];
  quickNotes: QuickNote[];
  sources: Source[];
  chunks: KnowledgeChunk[];
  threads: AIThread[];
  messages: AIMessage[];
  decks: FlashcardDeck[];
  flashcards: Flashcard[];
  reviewLogs: ReviewLog[];
  quizzes: Quiz[];
  quizQuestions: QuizQuestion[];
  quizAttempts: QuizAttempt[];
  studySessions: StudySession[];
  activityEvents: ActivityEvent[];
  settings: UserSettings;
  lastVisitedPageId: string | null;
}
