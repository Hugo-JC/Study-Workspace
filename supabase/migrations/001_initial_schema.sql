-- Study Workspace — Initial PostgreSQL + pgvector + RLS Schema
-- Version: 001

create extension if not exists pgcrypto;
create extension if not exists vector;

-- 1. Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Estudante',
  avatar_path text,
  locale text not null default 'pt',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Workspaces (private personal workspace in MVP)
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'O Meu Workspace',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_workspaces_owner on public.workspaces(owner_id);

-- 3. Notebooks
create table if not exists public.notebooks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null,
  description text not null default '',
  icon text not null default 'BookOpen',
  color text not null default '#3B82F6',
  is_favorite boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_notebooks_workspace on public.notebooks(workspace_id);

-- 4. Folders
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  notebook_id uuid not null references public.notebooks(id) on delete cascade,
  parent_folder_id uuid references public.folders(id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_folders_notebook on public.folders(notebook_id);

-- 5. Pages
create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  notebook_id uuid not null references public.notebooks(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete set null,
  parent_page_id uuid references public.pages(id) on delete cascade,
  title text not null,
  content_json jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb,
  content_text text not null default '',
  learning_status text not null default 'not_started' check (learning_status in ('not_started','learning','learned','review')),
  is_favorite boolean not null default false,
  sort_order integer not null default 0,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_pages_notebook on public.pages(notebook_id);
create index if not exists idx_pages_updated_at on public.pages(updated_at desc);

-- 6. Tags & Page Tags
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  color text not null default '#3B82F6',
  unique(workspace_id, name)
);
create table if not exists public.page_tags (
  page_id uuid not null references public.pages(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (page_id, tag_id)
);

-- 7. Sources & Relations
create table if not exists public.sources (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null,
  source_type text not null check (source_type in ('pdf','txt','md','docx')),
  storage_path text not null,
  external_url text,
  mime_type text not null,
  size_bytes bigint not null default 0,
  checksum text,
  processing_status text not null default 'queued' check (processing_status in ('uploading','queued','processing','ready','failed','unsupported')),
  processing_error text,
  extracted_text text not null default '',
  page_count integer,
  ai_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_sources_workspace on public.sources(workspace_id);

create table if not exists public.notebook_sources (
  notebook_id uuid not null references public.notebooks(id) on delete cascade,
  source_id uuid not null references public.sources(id) on delete cascade,
  primary key (notebook_id, source_id)
);

create table if not exists public.page_sources (
  page_id uuid not null references public.pages(id) on delete cascade,
  source_id uuid not null references public.sources(id) on delete cascade,
  primary key (page_id, source_id)
);

-- 8. Knowledge Chunks (pgvector 768 dims for gemini-embedding-2)
create table if not exists public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  origin_type text not null check (origin_type in ('page','source')),
  origin_id uuid not null,
  chunk_index integer not null,
  content text not null,
  embedding vector(768),
  embedding_model text not null default 'gemini-embedding-2',
  embedding_dimensions integer not null default 768,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_chunks_workspace on public.knowledge_chunks(workspace_id);
create index if not exists idx_chunks_origin on public.knowledge_chunks(origin_type, origin_id);

-- 9. AI Threads & Messages
create table if not exists public.ai_threads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null,
  context_mode text not null default 'general' check (context_mode in ('general','page','notebook','selected_sources')),
  context_refs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_ai_threads_workspace on public.ai_threads(workspace_id, updated_at desc);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.ai_threads(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  content_parts jsonb not null default '[]'::jsonb,
  citations jsonb not null default '[]'::jsonb,
  model text,
  usage jsonb,
  feedback text check (feedback in ('up','down')),
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_messages_thread on public.ai_messages(thread_id, created_at asc);

-- 10. Flashcard Decks, Cards & Review Logs
create table if not exists public.flashcard_decks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  notebook_id uuid references public.notebooks(id) on delete set null,
  title text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.flashcard_decks(id) on delete cascade,
  front text not null,
  back text not null,
  source_page_id uuid references public.pages(id) on delete set null,
  fsrs_state jsonb not null default '{}'::jsonb,
  due_at timestamptz not null default now(),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_flashcards_due on public.flashcards(due_at);

create table if not exists public.review_logs (
  id uuid primary key default gen_random_uuid(),
  flashcard_id uuid not null references public.flashcards(id) on delete cascade,
  rating text not null check (rating in ('again','hard','good','easy')),
  reviewed_at timestamptz not null default now(),
  elapsed_days integer not null default 0,
  scheduled_days integer not null default 0,
  state_before jsonb not null default '{}'::jsonb,
  state_after jsonb not null default '{}'::jsonb
);

-- 11. Quizzes, Questions, Attempts & Answers
create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  notebook_id uuid references public.notebooks(id) on delete set null,
  title text not null,
  source_refs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  question_type text not null check (question_type in ('multiple_choice','true_false','short_answer')),
  prompt text not null,
  options jsonb not null default '[]'::jsonb,
  answer_key text not null,
  explanation text not null default '',
  sort_order integer not null default 0
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  score numeric(5,2) not null default 0,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
  question_id uuid not null references public.quiz_questions(id) on delete cascade,
  answer text not null,
  is_correct boolean not null default false,
  feedback text not null default ''
);

-- 12. Study Sessions & Activity Events
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  notebook_id uuid references public.notebooks(id) on delete set null,
  page_id uuid references public.pages(id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer not null default 0,
  status text not null default 'active' check (status in ('active','paused','completed','abandoned'))
);

create table if not exists public.activity_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  event_type text not null,
  entity_type text not null,
  entity_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_activity_workspace_created on public.activity_events(workspace_id, created_at desc);

-- 13. User Settings
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('system','dark','light')),
  ai_preferences jsonb not null default '{"confirmDrafts":true,"defaultMode":"general"}'::jsonb,
  review_preferences jsonb not null default '{"dailyGoal":20}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helper: Ownership check function
create or replace function public.owns_workspace(ws_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.workspaces
    where id = ws_id and owner_id = auth.uid()
  );
$$;

-- Enable RLS on all user tables
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.notebooks enable row level security;
alter table public.folders enable row level security;
alter table public.pages enable row level security;
alter table public.tags enable row level security;
alter table public.page_tags enable row level security;
alter table public.sources enable row level security;
alter table public.notebook_sources enable row level security;
alter table public.page_sources enable row level security;
alter table public.knowledge_chunks enable row level security;
alter table public.ai_threads enable row level security;
alter table public.ai_messages enable row level security;
alter table public.flashcard_decks enable row level security;
alter table public.flashcards enable row level security;
alter table public.review_logs enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.study_sessions enable row level security;
alter table public.activity_events enable row level security;
alter table public.user_settings enable row level security;

-- RLS Policies
create policy "profiles_own" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "workspaces_own" on public.workspaces for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "notebooks_own" on public.notebooks for all using (public.owns_workspace(workspace_id)) with check (public.owns_workspace(workspace_id));
create policy "folders_own" on public.folders for all using (exists (select 1 from public.notebooks n where n.id = notebook_id and public.owns_workspace(n.workspace_id))) with check (exists (select 1 from public.notebooks n where n.id = notebook_id and public.owns_workspace(n.workspace_id)));
create policy "pages_own" on public.pages for all using (exists (select 1 from public.notebooks n where n.id = notebook_id and public.owns_workspace(n.workspace_id))) with check (exists (select 1 from public.notebooks n where n.id = notebook_id and public.owns_workspace(n.workspace_id)));
create policy "tags_own" on public.tags for all using (public.owns_workspace(workspace_id)) with check (public.owns_workspace(workspace_id));
create policy "page_tags_own" on public.page_tags for all using (exists (select 1 from public.pages p join public.notebooks n on n.id = p.notebook_id where p.id = page_id and public.owns_workspace(n.workspace_id))) with check (exists (select 1 from public.pages p join public.notebooks n on n.id = p.notebook_id where p.id = page_id and public.owns_workspace(n.workspace_id)));
create policy "sources_own" on public.sources for all using (public.owns_workspace(workspace_id)) with check (public.owns_workspace(workspace_id));
create policy "notebook_sources_own" on public.notebook_sources for all using (exists (select 1 from public.notebooks n where n.id = notebook_id and public.owns_workspace(n.workspace_id))) with check (exists (select 1 from public.notebooks n where n.id = notebook_id and public.owns_workspace(n.workspace_id)));
create policy "page_sources_own" on public.page_sources for all using (exists (select 1 from public.pages p join public.notebooks n on n.id = p.notebook_id where p.id = page_id and public.owns_workspace(n.workspace_id))) with check (exists (select 1 from public.pages p join public.notebooks n on n.id = p.notebook_id where p.id = page_id and public.owns_workspace(n.workspace_id)));
create policy "chunks_own" on public.knowledge_chunks for all using (public.owns_workspace(workspace_id)) with check (public.owns_workspace(workspace_id));
create policy "ai_threads_own" on public.ai_threads for all using (public.owns_workspace(workspace_id)) with check (public.owns_workspace(workspace_id));
create policy "ai_messages_own" on public.ai_messages for all using (exists (select 1 from public.ai_threads t where t.id = thread_id and public.owns_workspace(t.workspace_id))) with check (exists (select 1 from public.ai_threads t where t.id = thread_id and public.owns_workspace(t.workspace_id)));
create policy "decks_own" on public.flashcard_decks for all using (public.owns_workspace(workspace_id)) with check (public.owns_workspace(workspace_id));
create policy "flashcards_own" on public.flashcards for all using (exists (select 1 from public.flashcard_decks d where d.id = deck_id and public.owns_workspace(d.workspace_id))) with check (exists (select 1 from public.flashcard_decks d where d.id = deck_id and public.owns_workspace(d.workspace_id)));
create policy "review_logs_own" on public.review_logs for all using (exists (select 1 from public.flashcards f join public.flashcard_decks d on d.id = f.deck_id where f.id = flashcard_id and public.owns_workspace(d.workspace_id))) with check (exists (select 1 from public.flashcards f join public.flashcard_decks d on d.id = f.deck_id where f.id = flashcard_id and public.owns_workspace(d.workspace_id)));
create policy "quizzes_own" on public.quizzes for all using (public.owns_workspace(workspace_id)) with check (public.owns_workspace(workspace_id));
create policy "quiz_questions_own" on public.quiz_questions for all using (exists (select 1 from public.quizzes q where q.id = quiz_id and public.owns_workspace(q.workspace_id))) with check (exists (select 1 from public.quizzes q where q.id = quiz_id and public.owns_workspace(q.workspace_id)));
create policy "quiz_attempts_own" on public.quiz_attempts for all using (exists (select 1 from public.quizzes q where q.id = quiz_id and public.owns_workspace(q.workspace_id))) with check (exists (select 1 from public.quizzes q where q.id = quiz_id and public.owns_workspace(q.workspace_id)));
create policy "quiz_answers_own" on public.quiz_answers for all using (exists (select 1 from public.quiz_attempts a join public.quizzes q on q.id = a.quiz_id where a.id = attempt_id and public.owns_workspace(q.workspace_id))) with check (exists (select 1 from public.quiz_attempts a join public.quizzes q on q.id = a.quiz_id where a.id = attempt_id and public.owns_workspace(q.workspace_id)));
create policy "study_sessions_own" on public.study_sessions for all using (public.owns_workspace(workspace_id)) with check (public.owns_workspace(workspace_id));
create policy "activity_events_own" on public.activity_events for all using (public.owns_workspace(workspace_id)) with check (public.owns_workspace(workspace_id));
create policy "user_settings_own" on public.user_settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Vector retrieval RPC scoped to authenticated user's workspace
create or replace function public.match_knowledge_chunks(
  p_workspace_id uuid,
  p_query_embedding vector(768),
  p_match_count integer default 6,
  p_origin_ids uuid[] default null
)
returns table (
  id uuid,
  origin_type text,
  origin_id uuid,
  chunk_index integer,
  content text,
  metadata jsonb,
  similarity float
)
language plpgsql
security invoker
set search_path = public
as $$
begin
  if not public.owns_workspace(p_workspace_id) then
    raise exception 'Unauthorized workspace access';
  end if;

  return query
  select
    kc.id,
    kc.origin_type,
    kc.origin_id,
    kc.chunk_index,
    kc.content,
    kc.metadata,
    1 - (kc.embedding <=> p_query_embedding) as similarity
  from public.knowledge_chunks kc
  where kc.workspace_id = p_workspace_id
    and kc.embedding is not null
    and (p_origin_ids is null or kc.origin_id = any(p_origin_ids))
  order by kc.embedding <=> p_query_embedding
  limit least(coalesce(p_match_count, 6), 20);
end;
$$;

-- Storage bucket (private) for source files
insert into storage.buckets (id, name, public, file_size_limit)
values ('source-files', 'source-files', false, 15728640)
on conflict (id) do nothing;

create policy "source_files_owner_select" on storage.objects
for select using (bucket_id = 'source-files' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "source_files_owner_insert" on storage.objects
for insert with check (bucket_id = 'source-files' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "source_files_owner_update" on storage.objects
for update using (bucket_id = 'source-files' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "source_files_owner_delete" on storage.objects
for delete using (bucket_id = 'source-files' and (storage.foldername(name))[1] = auth.uid()::text);
