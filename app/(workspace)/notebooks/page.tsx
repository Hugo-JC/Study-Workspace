'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Archive,
  LayoutGrid,
  List as ListIcon,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { FormattedDate } from '@/components/shared/FormattedDate';
import { NotebookIconBadge } from '@/components/shared/MascotLogo';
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
import { useWorkspaceStore } from '@/stores/workspace-store';

export default function NotebooksPage() {
  const router = useRouter();
  const data = useWorkspaceStore((s) => s.data);
  const createNotebook = useWorkspaceStore((s) => s.createNotebook);
  const updateNotebook = useWorkspaceStore((s) => s.updateNotebook);
  const deleteNotebook = useWorkspaceStore((s) => s.deleteNotebook);

  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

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
      .sort(
        (a, b) =>
          Number(b.is_favorite) - Number(a.is_favorite) ||
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
  }, [data.notebooks, search, showArchived]);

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
    <div className="mx-auto max-w-5xl space-y-7 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Cadernos
          </h1>
          <p className="text-sm text-muted-foreground">
            Personaliza capas, ícones e estrutura os teus apontamentos e fontes.
          </p>
        </div>

        <Button
          type="button"
          onClick={openCreateModal}
          className="self-start"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Novo caderno</span>
        </Button>
      </div>

      {/* Filter & View Mode Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs sm:flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar cadernos..."
            aria-label="Filtrar cadernos"
            className="pl-10"
          />
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2">
          <Tabs
            value={showArchived ? 'archived' : 'active'}
            onValueChange={(v) => setShowArchived(v === 'archived')}
          >
            <TabsList>
              <TabsTrigger value="active">Ativos</TabsTrigger>
              <TabsTrigger value="archived">Arquivados</TabsTrigger>
            </TabsList>
          </Tabs>

          <div
            role="group"
            aria-label="Modo de visualização"
            className="flex items-center rounded-xl border border-border bg-surface p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Vista em grelha"
              aria-pressed={viewMode === 'grid'}
              className={`flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-lg transition-colors ${
                viewMode === 'grid'
                  ? 'bg-surface-hover text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <LayoutGrid className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="Vista em lista"
              aria-pressed={viewMode === 'list'}
              className={`flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-lg transition-colors ${
                viewMode === 'list'
                  ? 'bg-surface-hover text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <ListIcon className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center space-y-4">
          <p className="text-sm font-medium text-foreground">
            {showArchived
              ? 'Nenhum caderno arquivado.'
              : 'Nenhum caderno encontrado.'}
          </p>
          {!showArchived && (
            <Button type="button" onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              <span>Criar caderno</span>
            </Button>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((nb) => {
            const pageCount = data.pages.filter(
              (p) => p.notebook_id === nb.id
            ).length;
            const sourceCount = data.sources.filter((s) =>
              s.notebook_ids.includes(nb.id)
            ).length;
            const coverGrad = getCoverGradient(nb.cover);
            return (
              <div
                key={nb.id}
                className="surface-card group flex flex-col justify-between overflow-hidden rounded-2xl transition-colors duration-150 hover:bg-surface-elevated/60"
              >
                <div>
                  {/* Optional Subtle Cover Strip */}
                  <div
                    className="h-14 w-full border-b border-border/50"
                    style={{
                      background:
                        coverGrad ||
                        `linear-gradient(135deg, ${nb.color}26 0%, transparent 100%)`,
                    }}
                  />

                  <div className="px-5 pb-4 pt-0">
                    <div className="-mt-5 flex items-end justify-between gap-2">
                      <Link
                        href={`/notebooks/${nb.id}`}
                        aria-label={`Abrir ${nb.title}`}
                      >
                        <NotebookIconBadge
                          icon={nb.icon}
                          color={nb.color}
                          size="md"
                        />
                      </Link>

                      <div className="flex shrink-0 items-center gap-0.5 pt-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(nb)}
                          aria-label={`Personalizar ${nb.title}`}
                          className="flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateNotebook(nb.id, { is_favorite: !nb.is_favorite })
                          }
                          aria-label={`Favorito: ${nb.title}`}
                          className="flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              nb.is_favorite ? 'fill-warning text-warning' : ''
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateNotebook(nb.id, {
                              archived_at: nb.archived_at
                                ? null
                                : new Date().toISOString(),
                            })
                          }
                          aria-label={
                            nb.archived_at
                              ? `Restaurar ${nb.title}`
                              : `Arquivar ${nb.title}`
                          }
                          className="flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteNotebook(nb.id)}
                          aria-label={`Eliminar ${nb.title}`}
                          className="flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-hover hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <Link href={`/notebooks/${nb.id}`} className="mt-3 block">
                      <h2 className="truncate font-heading text-base font-semibold text-foreground transition-colors group-hover:text-accent-teal">
                        {nb.title}
                      </h2>
                    </Link>

                    {nb.description && (
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {nb.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border/60 px-5 py-3 text-xs text-muted-foreground">
                  <span className="tabular-nums">
                    {pageCount} página(s) · {sourceCount} fonte(s)
                  </span>
                  <span className="tabular-nums">
                    <FormattedDate date={nb.updated_at} pattern="d 'de' MMM" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="surface-card divide-y divide-border/70 rounded-2xl">
          {filtered.map((nb) => {
            const pageCount = data.pages.filter(
              (p) => p.notebook_id === nb.id
            ).length;
            const sourceCount = data.sources.filter((s) =>
              s.notebook_ids.includes(nb.id)
            ).length;
            return (
              <div
                key={nb.id}
                className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-surface-elevated/60"
              >
                <Link
                  href={`/notebooks/${nb.id}`}
                  className="flex min-w-0 flex-1 items-center gap-3.5"
                >
                  <NotebookIconBadge
                    icon={nb.icon}
                    color={nb.color}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-heading text-sm font-semibold text-foreground">
                      {nb.title}
                    </p>
                    {nb.description && (
                      <p className="truncate text-xs text-muted-foreground">
                        {nb.description}
                      </p>
                    )}
                  </div>
                </Link>

                <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
                  <span className="hidden tabular-nums sm:inline">
                    {pageCount} pág · {sourceCount} fontes
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditModal(nb)}
                    aria-label={`Personalizar ${nb.title}`}
                    className="rounded-lg p-1.5 hover:bg-surface-hover hover:text-foreground"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateNotebook(nb.id, { is_favorite: !nb.is_favorite })
                    }
                    aria-label={`Favorito: ${nb.title}`}
                    className="rounded-lg p-1.5 hover:bg-surface-hover hover:text-foreground"
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        nb.is_favorite ? 'fill-warning text-warning' : ''
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
            <div className="overflow-hidden rounded-xl border border-border">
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
                    onClick={() => setColor(sw.value)}
                    className={`h-7 w-7 rounded-full border transition-transform ${
                      color === sw.value
                        ? 'scale-110 border-foreground ring-2 ring-foreground/25'
                        : 'border-border hover:scale-105'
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
                    className={`flex h-10 sm:h-9 items-center justify-center rounded-lg border transition-colors ${
                      icon === iconName
                        ? 'border-accent-teal bg-accent/40'
                        : 'border-border hover:bg-surface-hover'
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
                    className={`flex h-10 sm:h-9 items-center justify-center rounded-lg border text-base transition-colors ${
                      icon === emoji
                        ? 'border-accent-teal bg-accent/40'
                        : 'border-border hover:bg-surface-hover'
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
                    className={`overflow-hidden rounded-xl border text-left transition-all ${
                      cover === preset.id
                        ? 'border-accent-teal ring-1 ring-accent-teal/40'
                        : 'border-border hover:border-foreground/30'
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
