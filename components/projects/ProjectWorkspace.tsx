'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle, ArrowLeft, BookPlus, Check, CheckSquare, Columns2, Copy, Download, Eye, FilePlus2, FileText, History, Link2, Loader2, LogOut,
  MessageSquare, MessageSquarePlus, MoreHorizontal, Pencil, PenLine, Plus, Save, Trash2, Users,
} from 'lucide-react';
import { motion, MotionConfig } from 'motion/react';
import { toast } from 'sonner';
import { AnimatedBackLink } from '@/components/shared/AnimatedBackLink';
import { Button, buttonVariants } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { CommentsPanel } from '@/components/projects/CommentsPanel';
import { DiffStat, DiffView, useDiff } from '@/components/projects/DiffView';
import { EmojiPicker } from '@/components/projects/EmojiPicker';
import { HistoryPanel } from '@/components/projects/HistoryPanel';
import { MarkdownEditor, type MarkdownEditorHandle } from '@/components/projects/MarkdownEditor';
import { MarkdownPreview } from '@/components/projects/MarkdownPreview';
import { MembersPanel } from '@/components/projects/MembersPanel';
import { RefreshButton } from '@/components/projects/RefreshButton';
import { TasksPanel } from '@/components/projects/TasksPanel';
import { UserAvatar } from '@/components/projects/UserAvatar';
import { markSeen, useLastSynced, useSharedProjects } from '@/hooks/use-shared-projects';
import { useLocalPreference } from '@/hooks/use-local-preference';
import { KIND_LABEL, ROLE_LABEL, sharedAction, type SharedData, type SharedProject } from '@/lib/projects/client';
import { importSharedItem } from '@/lib/projects/import';
import { addTask, headings, parseTasks, toggleTask, wordCount } from '@/lib/projects/markdown';
import {
  parseSharedProjectPages,
  serializeSharedProjectPages,
  sharedPagesToReadableMarkdown,
  type SharedProjectPage,
} from '@/lib/projects/pages';
import { fullDate, timeAgo } from '@/lib/projects/time';
import { SPRING_SNAPPY } from '@/lib/motion';
import { cn } from '@/lib/utils';

type Tab = 'document' | 'tasks' | 'comments' | 'history' | 'members';
type ViewMode = 'edit' | 'split' | 'preview';
const VIEW_KEY = 'study-workspace:project-view-mode';
const VIEW_MODES = ['edit', 'split', 'preview'] as const;
const draftKey = (id: string) => `study-workspace:shared-draft:${id}`;

function readDraft(id: string, canEdit: boolean) {
  if (!canEdit || typeof window === 'undefined') return null;
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(id)) || 'null') as { content: string; version: number; baseContent: string } | null;
    return saved && typeof saved.content === 'string' && saved.content !== saved.baseContent ? saved : null;
  } catch { return null; }
}

export function ProjectWorkspace({ projectId }: { projectId: string }) {
  const { data, error, mutate, isValidating, isLoading } = useSharedProjects();
  const project = data?.projects.find((p) => p.id === projectId);

  if (error) {
    return (
      <CenteredState icon="⚠️" title="Não foi possível abrir o projeto" body={error.message}>
        {(error as { status?: number }).status === 401 ? <Link href="/login" className={buttonVariants({ size: 'sm' })}>Iniciar sessão</Link> : <Button size="sm" variant="outline" onClick={() => mutate()}>Tentar novamente</Button>}
      </CenteredState>
    );
  }
  if (!data || isLoading) return <WorkspaceSkeleton />;
  if (!project) {
    return (
      <CenteredState icon="🔒" title="Projeto indisponível" body="Este projeto foi eliminado ou já não tens acesso a ele.">
        <Link href="/projects" className={buttonVariants({ size: 'sm', variant: 'outline' })}><ArrowLeft data-icon="inline-start" /> Voltar aos projetos</Link>
      </CenteredState>
    );
  }
  return <Workspace key={project.id} project={project} userId={data.userId} refresh={() => mutate()} refreshing={isValidating} />;
}

function Workspace({ project, userId, refresh, refreshing }: { project: SharedProject; userId: string; refresh: () => Promise<unknown>; refreshing: boolean }) {
  const router = useRouter();
  const { mutate } = useSharedProjects();
  const canEdit = project.role !== 'viewer';
  const isOwner = project.role === 'owner';
  const editorRef = useRef<MarkdownEditorHandle>(null);

  const [tab, setTab] = useState<Tab>('document');
  const [storedView, setStoredView] = useLocalPreference<ViewMode>(VIEW_KEY, 'split', VIEW_MODES);
  const viewMode: ViewMode = canEdit ? storedView : 'preview';
  // Unsaved local work survives refreshes: start from it when there is one.
  const [recovered] = useState(() => readDraft(project.id, canEdit));
  const [draft, setDraft] = useState(recovered?.content ?? project.content);
  const [base, setBase] = useState(recovered ? { version: recovered.version, content: recovered.baseContent } : { version: project.version, content: project.content });
  const [syncedRemoteVersion, setSyncedRemoteVersion] = useState(project.version);
  const [activePageId, setActivePageId] = useState<string>('pg-1');
  const [renamingPageId, setRenamingPageId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [saveOpen, setSaveOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [selection, setSelection] = useState('');
  const [quote, setQuote] = useState('');
  const [confirm, setConfirm] = useState<null | 'delete' | 'leave'>(null);
  const syncedAt = useLastSynced();
  const dirty = draft !== base.content;
  const remoteAhead = project.version > base.version;

  // Render-time remote sync without useEffect setState.
  if (project.version !== syncedRemoteVersion) {
    setSyncedRemoteVersion(project.version);
    if (project.version > base.version && !dirty) {
      setDraft(project.content);
      setBase({ version: project.version, content: project.content });
    }
  }

  useEffect(() => {
    if (recovered) toast.info('Rascunho recuperado', { id: 'draft-recovered', description: 'As alterações que não guardaste foram restauradas.' });
  }, [recovered]);

  // Keep a local copy of unsaved work so nothing is lost on refresh or crash.
  useEffect(() => {
    const id = setTimeout(() => {
      if (dirty) localStorage.setItem(draftKey(project.id), JSON.stringify({ content: draft, version: base.version, baseContent: base.content }));
      else localStorage.removeItem(draftKey(project.id));
    }, 400);
    return () => clearTimeout(id);
  }, [draft, dirty, base, project.id]);

  useEffect(() => { markSeen(project.id, project.version); }, [project.id, project.version]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // Multi-page parsing over draft
  const pages = useMemo<SharedProjectPage[]>(
    () => parseSharedProjectPages(draft),
    [draft]
  );

  const activePage = useMemo(
    () => pages.find((p) => p.id === activePageId) ?? pages[0],
    [pages, activePageId]
  );

  const updatePages = useCallback(
    (nextPages: SharedProjectPage[]) => {
      setDraft(serializeSharedProjectPages(nextPages));
    },
    []
  );

  const updateActivePageContent = useCallback(
    (nextContent: string) => {
      const nextPages = pages.map((p) =>
        p.id === activePage.id ? { ...p, content: nextContent } : p
      );
      updatePages(nextPages);
    },
    [pages, activePage.id, updatePages]
  );

  const handleAddPage = () => {
    if (!canEdit) return;
    const newId = `pg-${crypto.randomUUID().slice(0, 8)}`;
    const nextPage: SharedProjectPage = {
      id: newId,
      title: `Página ${pages.length + 1}`,
      icon: '📄',
      content: '',
    };
    const nextPages = [...pages, nextPage];
    updatePages(nextPages);
    setActivePageId(newId);
    setRenamingPageId(newId);
    setRenameValue(nextPage.title);
  };

  const handleCommitPageRename = () => {
    if (!renamingPageId) return;
    const trimmed = renameValue.trim();
    if (trimmed) {
      updatePages(
        pages.map((p) => (p.id === renamingPageId ? { ...p, title: trimmed } : p))
      );
    }
    setRenamingPageId(null);
  };

  const handleUpdatePageIcon = (pageId: string, icon: string) => {
    if (!canEdit) return;
    updatePages(pages.map((p) => (p.id === pageId ? { ...p, icon } : p)));
  };

  const handleDeletePage = (pageId: string) => {
    if (!canEdit || pages.length <= 1) return;
    const nextPages = pages.filter((p) => p.id !== pageId);
    updatePages(nextPages);
    if (activePage.id === pageId) {
      setActivePageId(nextPages[0].id);
    }
    toast('Página removida', { description: 'Guarda para aplicar a alteração ao grupo.' });
  };

  const save = useCallback(async (opts?: { content?: string; message?: string; overwrite?: boolean; silent?: boolean }) => {
    const content = opts?.content ?? draft;
    const version = opts?.overwrite ? project.version : base.version;
    if (content === project.content && version === project.version) { setSaveOpen(false); return true; }
    setSaving(true);
    try {
      const result = await sharedAction<{ version: number }>({ action: 'save', projectId: project.id, content, version, message: (opts?.message ?? message).trim() || undefined });
      setBase({ version: result.version, content });
      setDraft(content);
      setMessage('');
      setSaveOpen(false);
      localStorage.removeItem(draftKey(project.id));
      markSeen(project.id, result.version);
      await mutate((current?: SharedData) => current && ({
        ...current,
        projects: current.projects.map((p) => p.id === project.id ? { ...p, content, version: result.version, updated_at: new Date().toISOString(), last_editor_id: userId, last_editor_name: 'Tu' } : p),
      }), { revalidate: true });
      if (!opts?.silent) toast.success(`Versão ${result.version} guardada`);
      return true;
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 409) {
        toast.warning('Há uma versão mais recente', { description: 'As tuas alterações continuam aqui. Compara antes de guardar.' });
        await refresh();
      } else toast.error(err instanceof Error ? err.message : 'Não foi possível guardar.');
      return false;
    } finally { setSaving(false); }
  }, [draft, base.version, project, message, mutate, refresh, userId]);

  const quickSave = useCallback(() => { if (canEdit && dirty && !remoteAhead && !saving) void save(); else if (remoteAhead && dirty) setCompareOpen(true); }, [canEdit, dirty, remoteAhead, saving, save]);

  // Global ⌘S when focus is outside the editor.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); quickSave(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [quickSave]);

  // Task actions save straight away unless there's an unsaved draft to respect.
  function applyTaskChange(next: string, label: string) {
    if (!canEdit) return;
    if (dirty || remoteAhead) { setDraft(next); toast(label, { description: 'Guarda para partilhar com o grupo.' }); return; }
    setDraft(next);
    void save({ content: next, message: label, silent: true });
  }

  function applyPageTaskChange(nextPageContent: string, label: string) {
    const nextPages = pages.map((p) =>
      p.id === activePage.id ? { ...p, content: nextPageContent } : p
    );
    applyTaskChange(serializeSharedProjectPages(nextPages), label);
  }

  const changeView = setStoredView;

  async function updateMeta(patch: Partial<Pick<SharedProject, 'title' | 'description' | 'icon'>>) {
    const next = { title: project.title, description: project.description, icon: project.icon, ...patch };
    if (!next.title.trim()) return;
    await mutate((current?: SharedData) => current && ({ ...current, projects: current.projects.map((p) => p.id === project.id ? { ...p, ...next } : p) }), { revalidate: false });
    try { await sharedAction({ action: 'update-meta', projectId: project.id, ...next }); void mutate(); }
    catch (err) { toast.error(err instanceof Error ? err.message : 'Não foi possível atualizar.'); void mutate(); }
  }

  function exportMarkdown() {
    const readable = sharedPagesToReadableMarkdown(project.title, pages);
    const blob = new Blob([readable], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `${project.title.replace(/[^\p{L}\p{N}\- ]/gu, '').trim() || 'projeto'}.md` });
    a.click();
    URL.revokeObjectURL(url);
  }

  async function runDanger() {
    const action = confirm;
    try {
      await sharedAction({ action, projectId: project.id });
      localStorage.removeItem(draftKey(project.id));
      toast.success(action === 'delete' ? 'Projeto eliminado' : 'Saíste do projeto');
      router.push('/projects');
      void mutate();
    } catch (err) { toast.error(err instanceof Error ? err.message : 'Não foi possível concluir.'); }
    finally { setConfirm(null); }
  }

  const tasks = useMemo(() => parseTasks(draft), [draft]);
  const outline = useMemo(() => headings(activePage.content), [activePage.content]);
  const pageWords = useMemo(() => wordCount(activePage.content), [activePage.content]);
  const totalWords = useMemo(
    () => pages.reduce((sum, p) => sum + wordCount(p.content), 0),
    [pages]
  );
  const { stats: draftStats } = useDiff(base.content, draft);

  const TABS: { id: Tab; label: string; icon: typeof FileText; count?: number }[] = [
    { id: 'document', label: pages.length > 1 ? 'Páginas' : 'Documento', icon: FileText, count: pages.length > 1 ? pages.length : undefined },
    { id: 'tasks', label: 'Tarefas', icon: CheckSquare, count: tasks.length ? tasks.filter((t) => !t.done).length : undefined },
    { id: 'comments', label: 'Comentários', icon: MessageSquare, count: project.open_comments || undefined },
    { id: 'history', label: 'Histórico', icon: History },
    { id: 'members', label: 'Membros', icon: Users, count: project.member_count },
  ];

  return (
    <MotionConfig reducedMotion="user">
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 pb-16">
      {/* Breadcrumb + actions */}
      <div className="flex items-center justify-between gap-2">
        <AnimatedBackLink href="/projects" label="Projetos" />
        <div className="flex shrink-0 items-center gap-1.5">
          <SaveState dirty={dirty} saving={saving} stats={draftStats} updatedAt={project.updated_at} />
          <RefreshButton compact onRefresh={refresh} loading={refreshing} lastUpdated={syncedAt} label="Procurar alterações" />
          {canEdit && (
            <Popover open={saveOpen} onOpenChange={setSaveOpen}>
              <PopoverTrigger render={<Button size="sm" disabled={!dirty || saving || remoteAhead} />}>
                {saving ? <Loader2 className="animate-spin" /> : <Save />}<span className="hidden sm:inline">Guardar</span>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 gap-3 p-3">
                <div>
                  <p className="text-sm font-semibold text-foreground">Guardar versão {base.version + 1}</p>
                  <p className="text-xs text-muted-foreground">Descreve o que mudou para o grupo perceber no histórico.</p>
                </div>
                <form onSubmit={(e) => { e.preventDefault(); void save(); }} className="flex flex-col gap-2.5">
                  <Input autoFocus value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ex.: Acrescentei nova página" maxLength={200} className="h-9" aria-label="Descrição da versão" />
                  <div className="flex items-center justify-between">
                    <DiffStat added={draftStats.added} removed={draftStats.removed} />
                    <Button type="submit" size="xs" disabled={saving}>{saving && <Loader2 className="animate-spin" />}Guardar versão</Button>
                  </div>
                </form>
              </PopoverContent>
            </Popover>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Mais opções" />}><MoreHorizontal /></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={async () => { await navigator.clipboard.writeText(window.location.href); toast.success('Link copiado', { description: 'Só membros do projeto o conseguem abrir.' }); }}><Link2 /> Copiar link</DropdownMenuItem>
                <DropdownMenuItem onClick={async () => { await navigator.clipboard.writeText(sharedPagesToReadableMarkdown(project.title, pages)); toast.success('Markdown copiado'); }}><Copy /> Copiar Markdown</DropdownMenuItem>
                <DropdownMenuItem onClick={exportMarkdown}><Download /> Exportar .md</DropdownMenuItem>
                <DropdownMenuItem onClick={() => { const route = importSharedItem(project, draft); toast.success(project.kind === 'deck' ? 'Deck copiado para os teus flashcards' : 'Copiado para os teus cadernos', { action: { label: 'Abrir', onClick: () => router.push(route) } }); }}>
                  <BookPlus /> {project.kind === 'deck' ? 'Copiar para os meus flashcards' : 'Copiar para os meus cadernos'}
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => setTab('history')}><History /> Histórico de versões <DropdownMenuShortcut>v{project.version}</DropdownMenuShortcut></DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTab('members')}><Users /> Gerir acesso</DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              {isOwner
                ? <DropdownMenuItem variant="destructive" onClick={() => setConfirm('delete')}><Trash2 /> Eliminar projeto</DropdownMenuItem>
                : <DropdownMenuItem variant="destructive" onClick={() => setConfirm('leave')}><LogOut /> Sair do projeto</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Page header, Notion-style */}
      <header className="flex flex-col gap-3 px-1">
        <EmojiPicker value={project.icon} onChange={(icon) => updateMeta({ icon })} disabled={!canEdit} size="lg" className="-ml-2" />
        <InlineField
          key={`t-${project.title}`}
          value={project.title}
          disabled={!canEdit}
          onCommit={(title) => updateMeta({ title })}
          maxLength={120}
          ariaLabel="Título do projeto"
          className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-[2.5rem] sm:leading-tight"
          placeholder="Sem título"
        />
        <InlineField
          key={`d-${project.description}`}
          value={project.description}
          disabled={!canEdit}
          onCommit={(description) => updateMeta({ description })}
          maxLength={500}
          ariaLabel="Descrição"
          className="text-[15px] text-muted-foreground"
          placeholder={canEdit ? 'Adicionar uma descrição...' : ''}
          allowEmpty
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-elevated px-2 py-1 font-medium">{KIND_LABEL[project.kind]}</span>
          <span className="inline-flex items-center gap-1.5">{canEdit ? <PenLine className="size-3.5" /> : <Eye className="size-3.5" />}{ROLE_LABEL[project.role]}</span>
          <span className="inline-flex items-center gap-1.5"><UserAvatar name={project.owner_name} seed={project.owner_id} size="xs" className="ring-0" /> Criado por {project.owner_id === userId ? 'ti' : project.owner_name}</span>
          <span title={fullDate(project.updated_at)}>Editado {timeAgo(project.updated_at)}{project.last_editor_name && project.last_editor_id !== userId ? ` por ${project.last_editor_name}` : ''}</span>
        </div>
      </header>

      {/* Conflict banner */}
      {remoteAhead && dirty && (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-warning/40 bg-warning-surface p-3.5 sm:flex-row sm:items-center sm:justify-between animate-in fade-in slide-in-from-top-1">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
            <p className="text-sm text-foreground"><span className="font-medium">{project.last_editor_name || 'Outra pessoa'} guardou a versão {project.version}.</span> <span className="text-muted-foreground">As tuas alterações continuam aqui, nada se perdeu.</span></p>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <Button size="xs" variant="outline" onClick={() => setCompareOpen(true)}>Comparar</Button>
            <Button size="xs" variant="ghost" onClick={() => { setDraft(project.content); setBase({ version: project.version, content: project.content }); toast('Atualizado para a versão mais recente'); }}>Usar a mais recente</Button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="-mx-1 flex items-center gap-1 overflow-x-auto border-b border-border/50 px-1 [scrollbar-width:none]" role="tablist" aria-label="Secções do projeto">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn('relative flex h-10 shrink-0 items-center gap-1.5 rounded-t-md px-3 text-sm font-medium transition-colors duration-150', tab === t.id ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}
          >
            <t.icon className="size-4" />
            {t.label}
            {t.count !== undefined && <span className="rounded-md bg-surface-elevated px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">{t.count}</span>}
            {tab === t.id && (
              <motion.span
                layoutId="project-tab-indicator"
                transition={SPRING_SNAPPY}
                className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-accent-teal"
              />
            )}
          </button>
        ))}
        {tab === 'document' && canEdit && (
          <div className="ml-auto hidden shrink-0 items-center gap-1.5 md:flex">
            {selection && (
              <Button size="xs" variant="ghost" onClick={() => { setQuote(selection); setTab('comments'); }} className="animate-in fade-in"><MessageSquarePlus /> Comentar seleção</Button>
            )}
            <Button size="xs" variant="ghost" onClick={handleAddPage} aria-label="Adicionar nova página ao projeto">
              <FilePlus2 className="size-3.5 text-accent-teal" />
              <span>Nova página</span>
            </Button>
            <div className="flex h-8 items-center rounded-lg bg-surface-elevated/75 p-0.5" role="group" aria-label="Modo de visualização">
              {([['edit', PenLine, 'Escrever'], ['split', Columns2, 'Dividir'], ['preview', Eye, 'Ler']] as const).map(([mode, Icon, label]) => (
                <Tooltip key={mode}>
                  <TooltipTrigger render={<button type="button" onClick={() => changeView(mode)} aria-pressed={viewMode === mode} aria-label={label} className={cn('flex h-full w-8 items-center justify-center rounded-md transition-[background-color,color,transform] duration-150 active:scale-95', viewMode === mode ? 'bg-surface text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground')} />}>
                    <Icon className="size-3.5" />
                  </TooltipTrigger>
                  <TooltipContent>{label}</TooltipContent>
                </Tooltip>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Multi-page Strip for Shared Workspace */}
      {tab === 'document' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-elevated/45 p-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
            {pages.map((pg) => {
              const isActive = pg.id === activePage.id;
              const isRenaming = renamingPageId === pg.id;
              return (
                <div
                  key={pg.id}
                  className={cn(
                    'group relative flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors duration-150',
                    isActive
                      ? 'bg-surface text-foreground shadow-xs'
                      : 'text-muted-foreground hover:bg-surface/60 hover:text-foreground'
                  )}
                >
                  {canEdit ? (
                    <EmojiPicker
                      value={pg.icon}
                      onChange={(icon) => handleUpdatePageIcon(pg.id, icon)}
                      size="sm"
                      className="h-5 w-5 text-xs"
                    />
                  ) : (
                    <span className="text-xs" aria-hidden="true">{pg.icon}</span>
                  )}

                  {isRenaming ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleCommitPageRename();
                      }}
                      className="flex items-center gap-1"
                    >
                      <input
                        autoFocus
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onBlur={handleCommitPageRename}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setRenamingPageId(null);
                        }}
                        maxLength={80}
                        aria-label="Novo nome da página"
                        className="w-32 rounded bg-surface-elevated px-1.5 py-0.5 text-xs text-foreground outline-none ring-1 ring-accent-teal"
                      />
                      <button type="submit" aria-label="Confirmar nome" className="text-accent-teal">
                        <Check className="size-3" />
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActivePageId(pg.id)}
                      onDoubleClick={() => {
                        if (!canEdit) return;
                        setRenamingPageId(pg.id);
                        setRenameValue(pg.title);
                      }}
                      className="max-w-[160px] truncate text-left"
                    >
                      {pg.title}
                    </button>
                  )}

                  {canEdit && !isRenaming && (
                    <div className={cn('flex items-center gap-0.5 transition-opacity', isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100')}>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingPageId(pg.id);
                          setRenameValue(pg.title);
                        }}
                        aria-label={`Renomear ${pg.title}`}
                        className="rounded p-0.5 text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                      >
                        <Pencil className="size-2.5" />
                      </button>
                      {pages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeletePage(pg.id)}
                          aria-label={`Remover ${pg.title}`}
                          className="rounded p-0.5 text-muted-foreground hover:bg-surface-hover hover:text-danger"
                        >
                          <Trash2 className="size-2.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {canEdit && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={handleAddPage}
              className="shrink-0 whitespace-nowrap"
            >
              <Plus className="size-3.5 text-accent-teal" />
              <span>Adicionar página</span>
            </Button>
          )}
        </div>
      )}

      <div className="surface-card overflow-hidden rounded-2xl" role="tabpanel">
        {tab === 'document' && (
          <div className="grid lg:grid-cols-[1fr_220px]">
            <div className={cn('grid min-w-0', canEdit && viewMode === 'split' && 'md:grid-cols-2 md:divide-x md:divide-border')}>
              {canEdit && viewMode !== 'preview' && (
                <MarkdownEditor
                  key={activePage.id}
                  ref={editorRef}
                  value={activePage.content}
                  onChange={updateActivePageContent}
                  onSave={quickSave}
                  onSelectionChange={setSelection}
                />
              )}
              {(!canEdit || viewMode !== 'edit') && (
                <div className={cn('min-w-0 overflow-y-auto px-5 py-5 sm:px-8', canEdit && viewMode === 'split' && 'hidden md:block md:max-h-[75vh]')}>
                  <MarkdownPreview
                    content={activePage.content}
                    onToggleTask={canEdit ? (line) => applyPageTaskChange(toggleTask(activePage.content, line), 'Tarefa atualizada') : undefined}
                  />
                </div>
              )}
            </div>
            <aside className="hidden border-l border-border p-4 lg:block">
              <div className="sticky top-4 flex flex-col gap-5">
                <div>
                  <p className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                    Nesta página · {activePage.title}
                  </p>
                  {outline.length === 0 ? <p className="text-xs text-muted-foreground">Usa # para criar títulos.</p> : (
                    <ul className="flex flex-col gap-0.5">
                      {outline.map((h) => (
                        <li key={h.line}>
                          <button type="button" onClick={() => { if (canEdit && viewMode !== 'preview') editorRef.current?.scrollToLine(h.line); }} className="w-full truncate rounded-md px-2 py-1 text-left text-xs text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground" style={{ paddingLeft: `${(h.level - 1) * 10 + 8}px` }}>{h.text}</button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <dl className="grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs">
                  <div><dt className="text-muted-foreground">Página</dt><dd className="font-medium tabular-nums text-foreground">{pageWords.toLocaleString('pt-PT')} pal.</dd></div>
                  <div><dt className="text-muted-foreground">Total projeto</dt><dd className="font-medium tabular-nums text-foreground">{totalWords.toLocaleString('pt-PT')} pal.</dd></div>
                  <div><dt className="text-muted-foreground">Páginas</dt><dd className="font-medium tabular-nums text-foreground">{pages.length}</dd></div>
                  <div><dt className="text-muted-foreground">Tarefas</dt><dd className="font-medium tabular-nums text-foreground">{tasks.filter((t) => t.done).length}/{tasks.length}</dd></div>
                </dl>
              </div>
            </aside>
          </div>
        )}
        {tab === 'tasks' && <TasksPanel content={draft} canEdit={canEdit} onToggle={(line) => applyTaskChange(toggleTask(draft, line), 'Tarefa atualizada')} onAdd={(text) => applyTaskChange(addTask(draft, text), 'Tarefa adicionada')} />}
        {tab === 'comments' && <div className="h-[min(70vh,640px)]"><CommentsPanel project={project} userId={userId} quote={quote} onClearQuote={() => setQuote('')} onChanged={() => void mutate()} /></div>}
        {tab === 'history' && <HistoryPanel project={project} canEdit={canEdit} onRestore={(content, msg) => save({ content, message: msg, overwrite: true })} />}
        {tab === 'members' && <MembersPanel project={project} userId={userId} onChanged={() => void mutate()} />}
      </div>

      {/* Compare local draft with latest */}
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="gap-4 sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>As tuas alterações vs. versão {project.version}</DialogTitle>
            <DialogDescription>A verde está o que só existe no teu rascunho; a vermelho, o que está na versão mais recente e o teu rascunho remove.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[55vh] overflow-y-auto"><DiffView before={project.content} after={draft} /></div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => { setDraft(project.content); setBase({ version: project.version, content: project.content }); setCompareOpen(false); }}>Descartar as minhas</Button>
            <Button onClick={async () => { if (await save({ overwrite: true, message: message || 'Alterações guardadas sobre uma versão mais recente' })) setCompareOpen(false); }} disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}Guardar as minhas por cima
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">Guardar por cima cria a versão {project.version + 1}; a versão {project.version} continua no histórico.</p>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === 'delete' ? 'Eliminar este projeto?' : 'Sair deste projeto?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === 'delete' ? 'O projeto, o histórico e os comentários são eliminados para todos os membros. Esta ação não pode ser anulada.' : 'Deixas de ver este projeto. O proprietário pode voltar a convidar-te.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={runDanger}>{confirm === 'delete' ? 'Eliminar' : 'Sair'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
    </MotionConfig>
  );
}

function SaveState({ dirty, saving, stats, updatedAt }: { dirty: boolean; saving: boolean; stats: { added: number; removed: number }; updatedAt: string }) {
  return (
    <span className="hidden items-center gap-2 pr-1 text-xs text-muted-foreground sm:flex" aria-live="polite">
      {saving ? <><Loader2 className="size-3 animate-spin" /> A guardar...</>
        : dirty ? <><span className="size-1.5 rounded-full bg-warning" /> Por guardar <DiffStat added={stats.added} removed={stats.removed} /></>
        : <><span className="size-1.5 rounded-full bg-success" /> Guardado {timeAgo(updatedAt)}</>}
    </span>
  );
}

function InlineField({ value, onCommit, disabled, className, placeholder, maxLength, ariaLabel, allowEmpty }: { value: string; onCommit: (v: string) => void; disabled?: boolean; className?: string; placeholder?: string; maxLength: number; ariaLabel: string; allowEmpty?: boolean }) {
  const [local, setLocal] = useState(value);
  function commit() {
    const next = local.trim();
    if (!allowEmpty && !next) { setLocal(value); return; }
    if (next !== value) onCommit(next);
  }
  if (disabled && !value) return null;
  return (
    <input
      value={local}
      disabled={disabled}
      onChange={(e) => setLocal(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setLocal(value); e.currentTarget.blur(); } }}
      maxLength={maxLength}
      aria-label={ariaLabel}
      placeholder={placeholder}
      className={cn('w-full rounded-md bg-transparent outline-none transition-colors placeholder:text-muted-foreground/50 disabled:cursor-text disabled:opacity-100 focus-visible:bg-surface-hover/40', className)}
    />
  );
}

function CenteredState({ icon, title, body, children }: { icon: string; title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-24 text-center">
      <span className="text-4xl">{icon}</span>
      <h1 className="font-heading text-xl font-semibold text-foreground">{title}</h1>
      <p className="text-sm text-muted-foreground">{body}</p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function WorkspaceSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5" aria-busy="true" aria-label="A carregar projeto">
      <div className="h-5 w-48 animate-pulse rounded bg-surface-elevated" />
      <div className="size-16 animate-pulse rounded-xl bg-surface-elevated" />
      <div className="h-10 w-2/3 animate-pulse rounded-lg bg-surface-elevated" />
      <div className="h-4 w-1/3 animate-pulse rounded bg-surface-elevated" />
      <div className="mt-4 h-[420px] animate-pulse rounded-2xl bg-surface-elevated/70" />
    </div>
  );
}
