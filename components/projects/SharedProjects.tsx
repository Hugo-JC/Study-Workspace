'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { FolderOpen, LayoutGrid, List, Mail, Plus, Search, Sparkles, X } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OptionSelect } from '@/components/ui/option-select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CreateProjectDialog } from '@/components/projects/CreateProjectDialog';
import { Notifications } from '@/components/projects/Notifications';
import { RefreshButton } from '@/components/projects/RefreshButton';
import { SharedProjectCard, SharedProjectCardSkeleton } from '@/components/projects/SharedProjectCard';
import { hasUnseenChanges, markSeen, useLastSynced, useSeenVersions, useSharedProjects } from '@/hooks/use-shared-projects';
import { useLocalPreference } from '@/hooks/use-local-preference';
import { KIND_LABEL, type SharedKind } from '@/lib/projects/client';
import { cn } from '@/lib/utils';

type Scope = 'all' | 'mine' | 'shared';
const VIEW_KEY = 'study-workspace:projects-view';
const VIEWS = ['grid', 'list'] as const;

export function SharedProjects() {
  const { data, error, mutate, isValidating, isLoading } = useSharedProjects();
  const seen = useSeenVersions();
  const [createOpen, setCreateOpen] = useState(false);
  const [scope, setScope] = useState<Scope>('all');
  const [kind, setKind] = useState<'all' | SharedKind>('all');
  const [sort, setSort] = useState<'recent' | 'name' | 'created'>('recent');
  const [query, setQuery] = useState('');
  const [view, changeView] = useLocalPreference(VIEW_KEY, 'grid', VIEWS);
  const syncedAt = useLastSynced();

  const projects = useMemo(() => data?.projects ?? [], [data]);
  const unseen = useMemo(() => projects.filter((p) => hasUnseenChanges(p, seen, data?.userId)), [projects, seen, data?.userId]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects
      .filter((p) => scope === 'all' || (scope === 'mine' ? p.owner_id === data?.userId : p.owner_id !== data?.userId))
      .filter((p) => kind === 'all' || p.kind === kind)
      .filter((p) => !q || `${p.title} ${p.description} ${p.owner_name}`.toLowerCase().includes(q))
      .sort((a, b) => sort === 'name' ? a.title.localeCompare(b.title, 'pt') : sort === 'created' ? b.created_at.localeCompare(a.created_at) : b.updated_at.localeCompare(a.updated_at));
  }, [projects, scope, kind, query, sort, data?.userId]);

  const unseenIds = new Set(unseen.map((p) => p.id));
  const kinds = Array.from(new Set(projects.map((p) => p.kind)));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-12">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-balance font-heading text-[28px] font-bold tracking-tight text-foreground">Projetos partilhados</h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">Documentos, cadernos e decks em que trabalhas com outras pessoas, com histórico de cada alteração.</p>
        </div>
        <div className="flex items-center gap-2">
          <RefreshButton onRefresh={() => mutate()} loading={isValidating && !isLoading} lastUpdated={syncedAt} />
          <Button size="sm" onClick={() => setCreateOpen(true)} disabled={Boolean(error)}><Plus /> Novo projeto</Button>
        </div>
      </header>

      {error ? (
        <div className="surface-card flex flex-col items-center gap-3 rounded-2xl px-6 py-12 text-center">
          <span className="flex size-11 items-center justify-center rounded-full bg-surface-elevated"><FolderOpen className="size-5 text-muted-foreground" /></span>
          <p className="max-w-md text-sm text-muted-foreground">{error.message}</p>
          {(error as { status?: number }).status === 401 ? <Link href="/login" className={buttonVariants({ size: 'sm' })}>Iniciar sessão</Link> : <Button size="sm" variant="outline" onClick={() => mutate()}>Tentar novamente</Button>}
        </div>
      ) : (
        <>
          {data && data.invitations.length > 0 && (
            <div className="flex flex-col gap-3 rounded-2xl border border-accent-teal/30 bg-accent/60 p-4 sm:flex-row sm:items-center sm:justify-between animate-in fade-in slide-in-from-top-1">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-surface text-accent-teal"><Mail className="size-4" /></span>
                <p className="text-sm text-foreground"><span className="font-semibold">{data.invitations.length} {data.invitations.length === 1 ? 'convite pendente' : 'convites pendentes'}</span><span className="text-muted-foreground"> à espera da tua resposta.</span></p>
              </div>
              <Notifications />
            </div>
          )}

          {unseen.length > 0 && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated/50 px-4 py-2.5 text-sm animate-in fade-in slide-in-from-top-1">
              <span className="flex items-center gap-2 text-muted-foreground"><Sparkles className="size-4 text-accent-teal" /><span><span className="font-medium text-foreground">{unseen.length}</span> {unseen.length === 1 ? 'espaço tem alterações novas' : 'espaços têm alterações novas'}</span></span>
              <Button variant="ghost" size="xs" onClick={() => unseen.forEach((p) => markSeen(p.id, p.version))}>Marcar como vistas</Button>
            </div>
          )}

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Tabs value={scope} onValueChange={(value) => setScope(value as Scope)}>
              <TabsList className="bg-surface-elevated/70">
                <TabsTrigger value="all">Todos</TabsTrigger>
                <TabsTrigger value="mine">Criados por mim</TabsTrigger>
                <TabsTrigger value="shared">Partilhados comigo</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Procurar..." aria-label="Procurar projetos" className="h-9 pl-8 pr-8" />
                {query && <button type="button" onClick={() => setQuery('')} aria-label="Limpar pesquisa" className="absolute right-2 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-surface-hover hover:text-foreground"><X className="size-3" /></button>}
              </div>
              {kinds.length > 1 && (
                <OptionSelect value={kind} onValueChange={(v) => setKind(v as 'all' | SharedKind)} aria-label="Tipo" className="h-9 w-[140px]">
                  <option value="all">Todos os tipos</option>
                  {kinds.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
                </OptionSelect>
              )}
              <OptionSelect value={sort} onValueChange={(v) => setSort(v as typeof sort)} aria-label="Ordenar" className="h-9 w-[150px]">
                <option value="recent">Editados recentemente</option>
                <option value="created">Criados recentemente</option>
                <option value="name">Nome (A-Z)</option>
              </OptionSelect>
              <div className="flex h-9 items-center rounded-xl border border-border p-0.5" role="group" aria-label="Vista">
                {(['grid', 'list'] as const).map((mode) => (
                  <button key={mode} type="button" onClick={() => changeView(mode)} aria-pressed={view === mode} aria-label={mode === 'grid' ? 'Grelha' : 'Lista'} className={cn('flex h-full w-8 items-center justify-center rounded-lg transition-colors', view === mode ? 'bg-surface-hover text-foreground' : 'text-muted-foreground hover:text-foreground')}>
                    {mode === 'grid' ? <LayoutGrid className="size-3.5" /> : <List className="size-3.5" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {!data ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <SharedProjectCardSkeleton key={i} />)}</div>
          ) : projects.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-16 text-center">
              <span className="text-4xl">🤝</span>
              <h2 className="font-heading text-lg font-semibold text-foreground">Ainda não tens espaços partilhados</h2>
              <p className="max-w-sm text-sm text-muted-foreground">Cria um projeto do zero, ou partilha um caderno, página ou deck de flashcards a partir do menu de cada um.</p>
              <div className="mt-2 flex gap-2">
                <Button size="sm" onClick={() => setCreateOpen(true)}><Plus /> Novo projeto</Button>
                <Link href="/notebooks" className={buttonVariants({ size: 'sm', variant: 'outline' })}>Ir para cadernos</Link>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-14 text-center">
              <p className="text-sm font-medium text-foreground">Nenhum resultado</p>
              <p className="text-sm text-muted-foreground">Experimenta outra pesquisa ou filtro.</p>
              <Button variant="ghost" size="sm" onClick={() => { setQuery(''); setKind('all'); setScope('all'); }}>Limpar filtros</Button>
            </div>
          ) : view === 'grid' ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((project) => <SharedProjectCard key={project.id} project={project} unseen={unseenIds.has(project.id)} />)}
            </div>
          ) : (
            <div className="surface-card divide-y divide-border overflow-hidden rounded-2xl">
              {filtered.map((project) => <SharedProjectCard key={project.id} project={project} view="list" unseen={unseenIds.has(project.id)} />)}
            </div>
          )}
        </>
      )}
      <CreateProjectDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
