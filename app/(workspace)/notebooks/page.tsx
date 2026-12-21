'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Archive, BookOpen, LayoutGrid, List as ListIcon, Plus, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { NotebookCard, NotebookRow, type NotebookCardActions } from '@/components/notebooks/NotebookCard';
import {
  isNotebookLockedForSession,
  SetNotebookLockDialog,
} from '@/components/notebooks/NotebookLockDialogs';
import { SharedWithYou } from '@/components/notebooks/SharedWithYou';
import { ShareNotebookDialog } from '@/components/projects/ShareNotebook';
import { NotebookIconBadge } from '@/components/shared/MascotLogo';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { OptionSelect } from '@/components/ui/option-select';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  COVER_PRESETS,
  getCoverGradient,
  NOTEBOOK_COLOR_SWATCHES,
  NOTEBOOK_LUCIDE_ICONS,
  PAGE_EMOJI_ICONS,
} from '@/lib/customization/presets';
import { useLocalPreference } from '@/hooks/use-local-preference';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { Notebook } from '@/types/workspace';

type NotebookSort = 'recent' | 'name' | 'pages' | 'created';
const VIEW_MODES = ['grid', 'list'] as const;
const SORTS: readonly NotebookSort[] = ['recent', 'name', 'pages', 'created'];

export default function NotebooksPage() {
  const router = useRouter();
  const data = useWorkspaceStore((s) => s.data);
  const createNotebook = useWorkspaceStore((s) => s.createNotebook);
  const updateNotebook = useWorkspaceStore((s) => s.updateNotebook);
  const deleteNotebook = useWorkspaceStore((s) => s.deleteNotebook);
  const unlockedNotebookIds = useUIStore((s) => s.unlockedNotebookIds);
  const lockNotebook = useUIStore((s) => s.lockNotebook);

  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [viewMode, changeViewMode] = useLocalPreference('study-workspace:notebooks-view', 'grid', VIEW_MODES);
  const [sort, changeSort] = useLocalPreference<NotebookSort>('study-workspace:notebooks-sort', 'recent', SORTS);
  const [shareTarget, setShareTarget] = useState<Notebook | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Notebook | null>(null);
  const [lockTarget, setLockTarget] = useState<Notebook | null>(null);


  // One pass over pages/sources instead of filtering per card.
  const statsById = useMemo(() => {
    const map = new Map<string, { pageCount: number; sourceCount: number; recentPages: { id: string; title: string; icon?: string | null; updated_at: string }[] }>();
    const entry = (id: string) => { let e = map.get(id); if (!e) { e = { pageCount: 0, sourceCount: 0, recentPages: [] }; map.set(id, e); } return e; };
    for (const page of data.pages) { const e = entry(page.notebook_id); e.pageCount++; e.recentPages.push({ id: page.id, title: page.title, icon: page.icon, updated_at: page.updated_at }); }
    for (const source of data.sources) for (const id of source.notebook_ids) entry(id).sourceCount++;
    for (const e of map.values()) e.recentPages = e.recentPages.sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 2);
    return map;
  }, [data.pages, data.sources]);
  const stats = (id: string) => statsById.get(id) ?? { pageCount: 0, sourceCount: 0, recentPages: [] };
  const activeCount = data.notebooks.filter((n) => !n.archived_at).length;

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#2DD4BF');
  const [icon, setIcon] = useState('BookOpen');
  const [cover, setCover] = useState<string | null>('ocean-mist');
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.notebooks
      .filter((n) => (showArchived ? Boolean(n.archived_at) : !n.archived_at))
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.description.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const fav = Number(b.is_favorite) - Number(a.is_favorite);
        if (fav) return fav;
        if (sort === 'name') return a.title.localeCompare(b.title, 'pt');
        if (sort === 'pages') return (statsById.get(b.id)?.pageCount ?? 0) - (statsById.get(a.id)?.pageCount ?? 0);
        if (sort === 'created') return b.created_at.localeCompare(a.created_at);
        return b.updated_at.localeCompare(a.updated_at);
      });
  }, [data.notebooks, search, showArchived, sort, statsById]);

  const openCreateModal = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setColor('#2DD4BF');
    setIcon('BookOpen');
    setCover('ocean-mist');
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (nb: (typeof data.notebooks)[number]) => {
    setEditingId(nb.id);
    setTitle(nb.title);
    setDescription(nb.description);
    setColor(nb.color || '#2DD4BF');
    setIcon(nb.icon || 'BookOpen');
    setCover(nb.cover ?? null);
    setError('');
    setModalOpen(true);
  };

  const cardActions = useMemo<NotebookCardActions>(() => ({
    onEdit: (nb) => openEditModal(nb),
    onToggleFavorite: (nb) => updateNotebook(nb.id, { is_favorite: !nb.is_favorite }),
    onToggleArchive: (nb) => {
      const archiving = !nb.archived_at;
      updateNotebook(nb.id, { archived_at: archiving ? new Date().toISOString() : null });
      toast.success(archiving ? 'Caderno arquivado' : 'Caderno restaurado', archiving ? { action: { label: 'Anular', onClick: () => updateNotebook(nb.id, { archived_at: null }) } } : undefined);
    },
    onShare: (nb) => setShareTarget(nb),
    onManageLock: (nb) => setLockTarget(nb),
    onLockNow: (nb) => {
      lockNotebook(nb.id);
      toast.success(`"${nb.title}" trancado.`);
    },
    onDelete: (nb) => setDeleteTarget(nb),
    // openEditModal only calls stable state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [updateNotebook, lockNotebook]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('O nome do caderno é obrigatório.');
      return;
    }

    if (editingId) {
      updateNotebook(editingId, {
        title: title.trim(),
        description: description.trim(),
        color,
        icon,
        cover,
      });
      setModalOpen(false);
      return;
    }

    const created = createNotebook({
      title,
      description,
      color,
      icon,
      cover,
    });
    setModalOpen(false);
    router.push(`/notebooks/${created.id}`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-heading text-[28px] font-bold tracking-tight text-foreground">Cadernos</h1>
          <p className="text-sm text-muted-foreground">Organiza apontamentos e fontes por disciplina, e partilha-os com quem estuda contigo.</p>
        </div>
        <Button type="button" onClick={openCreateModal} size="sm" className="self-start sm:self-auto">
          <Plus aria-hidden="true" />
          <span>Novo caderno</span>
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={showArchived ? 'archived' : 'active'} onValueChange={(v) => setShowArchived(v === 'archived')}>
          <TabsList className="bg-surface-elevated/70">
            <TabsTrigger value="active">Ativos <span className="text-[11px] tabular-nums text-muted-foreground">{activeCount}</span></TabsTrigger>
            <TabsTrigger value="archived">Arquivados <span className="text-[11px] tabular-nums text-muted-foreground">{data.notebooks.length - activeCount}</span></TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:w-60 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Procurar cadernos..." aria-label="Procurar cadernos" className="h-9 pl-8 pr-8" />
            {search && (
              <button type="button" onClick={() => setSearch('')} aria-label="Limpar pesquisa" className="absolute right-2 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-surface-hover hover:text-foreground"><X className="size-3" /></button>
            )}
          </div>
          <OptionSelect value={sort} onValueChange={(v) => changeSort(v as NotebookSort)} aria-label="Ordenar cadernos" className="hidden h-9 w-[200px] sm:flex">
            <option value="recent">Editados recentemente</option>
            <option value="name">Nome (A-Z)</option>
            <option value="pages">Mais páginas</option>
            <option value="created">Criados recentemente</option>
          </OptionSelect>
          <div role="group" aria-label="Modo de visualização" className="flex h-9 shrink-0 items-center rounded-xl bg-surface-elevated/75 p-0.5">
            {(['grid', 'list'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => changeViewMode(mode)}
                aria-label={mode === 'grid' ? 'Vista em grelha' : 'Vista em lista'}
                aria-pressed={viewMode === mode}
                className={cn('flex h-full w-8 items-center justify-center rounded-lg transition-[background-color,color,transform] duration-150 active:scale-95', viewMode === mode ? 'bg-surface text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground')}
              >
                {mode === 'grid' ? <LayoutGrid className="size-3.5" /> : <ListIcon className="size-3.5" />}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="surface-card flex flex-col items-center gap-3 rounded-2xl px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-surface-elevated text-muted-foreground" aria-hidden="true">
            {search ? <Search className="size-5" /> : showArchived ? <Archive className="size-5" /> : <BookOpen className="size-5" />}
          </span>
          <p className="font-heading text-base font-semibold text-foreground">
            {search ? 'Nenhum caderno encontrado' : showArchived ? 'Nenhum caderno arquivado' : 'Cria o teu primeiro caderno'}
          </p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {search ? 'Experimenta outro termo de pesquisa.' : showArchived ? 'Os cadernos que arquivares aparecem aqui.' : 'Um caderno junta páginas, fontes e flashcards de uma disciplina.'}
          </p>
          {search ? <Button type="button" variant="ghost" size="sm" onClick={() => setSearch('')}>Limpar pesquisa</Button>
            : !showArchived && <Button type="button" size="sm" onClick={openCreateModal}><Plus /> Criar caderno</Button>}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((nb) => <NotebookCard key={nb.id} notebook={nb} isLocked={isNotebookLockedForSession(nb, unlockedNotebookIds)} {...stats(nb.id)} {...cardActions} />)}
        </div>
      ) : (
        <div className="surface-card divide-y divide-border/50 overflow-hidden rounded-2xl">
          {filtered.map((nb) => <NotebookRow key={nb.id} notebook={nb} isLocked={isNotebookLockedForSession(nb, unlockedNotebookIds)} {...stats(nb.id)} {...cardActions} />)}
        </div>
      )}

      {!showArchived && <SharedWithYou />}

      {shareTarget && <ShareNotebookDialog notebook={shareTarget} open={Boolean(shareTarget)} onOpenChange={(open) => !open && setShareTarget(null)} />}
      {lockTarget && <SetNotebookLockDialog notebook={lockTarget} open onOpenChange={(open) => !open && setLockTarget(null)} />}

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar “{deleteTarget?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>O caderno e as suas {deleteTarget ? stats(deleteTarget.id).pageCount : 0} páginas são eliminados. Se só queres escondê-lo, arquiva-o.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { if (deleteTarget) { deleteNotebook(deleteTarget.id); toast.success('Caderno eliminado'); } setDeleteTarget(null); }}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Rich Notebook Customization Dialog (Create & Edit) */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="p-6 sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingId ? 'Personalizar caderno' : 'Criar novo caderno'}
            </DialogTitle>
            <DialogDescription>
              Escolhe ícone, capa e cor para organizar o teu estudo visualmente.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            {/* Live Preview Strip */}
            <div className="surface-card overflow-hidden rounded-xl">
              <div
                className="h-14 w-full"
                style={{
                  background:
                    getCoverGradient(cover) ||
                    `linear-gradient(135deg, ${color}30 0%, transparent 100%)`,
                }}
              />
              <div className="flex items-center gap-3 bg-surface px-4 pb-3 pt-0">
                <div className="-mt-4">
                  <NotebookIconBadge icon={icon} color={color} size="md" />
                </div>
                <div className="min-w-0 pt-1">
                  <p className="truncate font-heading text-sm font-semibold text-foreground">
                    {title.trim() || 'Título do caderno'}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {description.trim() || 'Descrição breve do conteúdo'}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="nb-modal-title"
                className="block text-xs font-medium text-muted-foreground"
              >
                Nome do caderno
              </label>
              <Input
                id="nb-modal-title"
                type="text"
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Matemática Discreta"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="nb-modal-desc"
                className="block text-xs font-medium text-muted-foreground"
              >
                Descrição
              </label>
              <Input
                id="nb-modal-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Objetivos ou tópicos principais deste caderno..."
              />
            </div>

            {/* Color Swatches */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                Cor de destaque
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {NOTEBOOK_COLOR_SWATCHES.map((sw) => (
                  <button
                    key={sw.value}
                    type="button"
                    title={sw.label}
                    aria-label={sw.label}
                    aria-pressed={color === sw.value}
                    onClick={() => setColor(sw.value)}
                    className={`h-7 w-7 rounded-full transition-transform duration-150 ${
                      color === sw.value
                        ? 'scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-surface'
                        : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.value }}
                  />
                ))}
              </div>
            </div>

            {/* Icon Picker (Lucide + Emojis) */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                Ícone do caderno
              </p>
              <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
                {NOTEBOOK_LUCIDE_ICONS.map((iconName) => (
                  <button
                    key={iconName}
                    type="button"
                    onClick={() => setIcon(iconName)}
                    aria-label={`Ícone ${iconName}`}
                    aria-pressed={icon === iconName}
                    className={`flex h-10 sm:h-9 items-center justify-center rounded-lg transition-all duration-150 ${
                      icon === iconName
                        ? 'bg-accent ring-2 ring-accent-teal'
                        : 'bg-surface-elevated/60 hover:bg-surface-hover'
                    }`}
                  >
                    <NotebookIconBadge icon={iconName} color={color} size="xs" />
                  </button>
                ))}
                {PAGE_EMOJI_ICONS.slice(0, 6).map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setIcon(emoji)}
                    aria-label={`Ícone ${emoji}`}
                    aria-pressed={icon === emoji}
                    className={`flex h-10 sm:h-9 items-center justify-center rounded-lg text-base transition-all duration-150 ${
                      icon === emoji
                        ? 'bg-accent ring-2 ring-accent-teal'
                        : 'bg-surface-elevated/60 hover:bg-surface-hover'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            {/* Cover Presets */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">
                  Capa do caderno
                </p>
                {cover && (
                  <button
                    type="button"
                    onClick={() => setCover(null)}
                    className="text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    Usar só cor sólida
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {COVER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setCover(preset.id)}
                    aria-pressed={cover === preset.id}
                    className={`overflow-hidden rounded-xl bg-surface-elevated/60 text-left transition-all duration-150 ${
                      cover === preset.id
                        ? 'ring-2 ring-accent-teal'
                        : 'hover:bg-surface-hover'
                    }`}
                  >
                    <div
                      className="h-7 w-full"
                      style={{ background: preset.gradient }}
                    />
                    <span className="block truncate px-2 py-1 text-[10px] text-foreground">
                      {preset.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p className="text-xs font-medium text-danger" role="alert">
                {error}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit">
                {editingId ? 'Guardar alterações' : 'Criar caderno'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
