'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, FileText, Layers, StickyNote } from 'lucide-react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  COVER_PRESETS,
  NOTEBOOK_COLOR_SWATCHES,
  NOTEBOOK_LUCIDE_ICONS,
  PAGE_EMOJI_ICONS,
} from '@/lib/customization/presets';
import { useUIStore, type QuickCreateTab } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

export function QuickCreateModal() {
  const router = useRouter();
  const open = useUIStore((s) => s.quickCreateOpen);
  const setOpen = useUIStore((s) => s.setQuickCreateOpen);
  const tab = useUIStore((s) => s.quickCreateTab);
  const activeNotebookId = useUIStore((s) => s.activeNotebookId);

  const allNotebooks = useWorkspaceStore((s) => s.data.notebooks);
  const notebooks = useMemo(
    () => allNotebooks.filter((n) => !n.archived_at),
    [allNotebooks]
  );
  const createNotebook = useWorkspaceStore((s) => s.createNotebook);
  const createQuickNote = useWorkspaceStore((s) => s.createQuickNote);
  const createPage = useWorkspaceStore((s) => s.createPage);
  const createDeck = useWorkspaceStore((s) => s.createDeck);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#2DD4BF');
  const [icon, setIcon] = useState('BookOpen');
  const [cover, setCover] = useState<string | null>('ocean-mist');
  const [selectedNotebookId, setSelectedNotebookId] = useState<string>('');
  const [error, setError] = useState('');

  const effectiveNotebookId =
    selectedNotebookId || activeNotebookId || notebooks[0]?.id || '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Escreve um título antes de criar.');
      return;
    }

    if (tab === 'notebook') {
      const nb = createNotebook({
        title,
        description,
        color,
        icon,
        cover,
      });
      setTitle('');
      setDescription('');
      setOpen(false);
      router.push(`/notebooks/${nb.id}`);
      return;
    }

    if (tab === 'note') {
      const note = createQuickNote({
        title,
        initialText: description,
      });
      setTitle('');
      setDescription('');
      setOpen(false);
      router.push(`/notes?id=${note.id}`);
      return;
    }

    if (tab === 'page') {
      if (!effectiveNotebookId) {
        setError('Cria primeiro um caderno para guardar esta página.');
        return;
      }
      const page = createPage({
        notebookId: effectiveNotebookId,
        title,
      });
      setTitle('');
      setOpen(false);
      router.push(`/pages/${page.id}`);
      return;
    }

    const deck = createDeck({
      title,
      description,
      notebookId: effectiveNotebookId || null,
    });
    setTitle('');
    setDescription('');
    setOpen(false);
    router.push(`/study/flashcards/${deck.id}`);
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => setOpen(nextOpen)}>
      <DialogContent className="max-h-[88dvh] overflow-y-auto p-4 sm:max-w-md sm:p-6">
        <DialogHeader>
          <DialogTitle>Criar no workspace</DialogTitle>
          <DialogDescription>
            Adiciona um caderno, nota rápida de página única, página ou deck de flashcards.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(val) => {
            setOpen(true, val as QuickCreateTab);
            setError('');
          }}
        >
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="notebook">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Caderno</span>
            </TabsTrigger>
            <TabsTrigger value="note">
              <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Nota</span>
            </TabsTrigger>
            <TabsTrigger value="page">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Página</span>
            </TabsTrigger>
            <TabsTrigger value="deck">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Deck</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="quick-create-title"
              className="block text-xs font-medium text-muted-foreground"
            >
              Título
            </label>
            <Input
              id="quick-create-title"
              type="text"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                tab === 'notebook'
                  ? 'Ex.: Arquitetura de Computadores'
                  : tab === 'note'
                    ? 'Ex.: Ideias para o resumo'
                    : tab === 'page'
                      ? 'Ex.: Pipeline de Instruções'
                      : 'Ex.: Revisão de Protocolos'
              }
            />
          </div>

          {(tab === 'page' || tab === 'deck') && notebooks.length > 0 && (
            <div className="space-y-1.5">
              <label
                htmlFor="quick-create-notebook"
                className="block text-xs font-medium text-muted-foreground"
              >
                Caderno associado
              </label>
              <Select
                value={effectiveNotebookId}
                onValueChange={(val) => setSelectedNotebookId(val ?? '')}
              >
                <SelectTrigger id="quick-create-notebook" className="w-full">
                  <SelectValue placeholder="Selecionar caderno" />
                </SelectTrigger>
                <SelectContent>
                  {notebooks.map((nb) => (
                    <SelectItem key={nb.id} value={nb.id}>
                      {nb.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {(tab === 'notebook' || tab === 'deck' || tab === 'note') && (
            <div className="space-y-1.5">
              <label
                htmlFor="quick-create-desc"
                className="block text-xs font-medium text-muted-foreground"
              >
                {tab === 'note' ? 'Texto inicial opcional' : 'Descrição opcional'}
              </label>
              <Input
                id="quick-create-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={tab === 'note' ? 'Escreve uma ideia rápida...' : 'Breve resumo do conteúdo...'}
              />
            </div>
          )}

          {tab === 'notebook' && (
            <div className="space-y-3 rounded-xl bg-surface-elevated/55 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Cor & ícone
                </span>
                <div className="flex flex-wrap items-center gap-2 sm:gap-1.5">
                  {NOTEBOOK_COLOR_SWATCHES.slice(0, 6).map((sw) => (
                    <button
                      key={sw.value}
                      type="button"
                      onClick={() => setColor(sw.value)}
                      aria-label={sw.label}
                      className={`h-7 w-7 rounded-full transition-transform duration-150 sm:h-5 sm:w-5 ${
                        color === sw.value
                          ? 'scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-surface'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.value }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8 sm:gap-1">
                {NOTEBOOK_LUCIDE_ICONS.slice(0, 5).map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIcon(ic)}
                    aria-label={`Ícone ${ic}`}
                    className={`flex h-10 items-center justify-center rounded-lg transition-all duration-150 sm:h-8 ${
                      icon === ic
                        ? 'bg-accent ring-2 ring-accent-teal'
                        : 'bg-surface/60 hover:bg-surface-hover'
                    }`}
                  >
                    <NotebookIconBadge icon={ic} color={color} size="xs" />
                  </button>
                ))}
                {PAGE_EMOJI_ICONS.slice(0, 3).map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setIcon(em)}
                    className={`flex h-10 items-center justify-center rounded-lg text-sm transition-all duration-150 sm:h-8 ${
                      icon === em
                        ? 'bg-accent ring-2 ring-accent-teal'
                        : 'bg-surface/60 hover:bg-surface-hover'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {COVER_PRESETS.slice(0, 3).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setCover(cover === preset.id ? null : preset.id)}
                    className={`overflow-hidden rounded-lg bg-surface/60 text-left transition-all duration-150 ${
                      cover === preset.id
                        ? 'ring-2 ring-accent-teal'
                        : 'hover:bg-surface-hover'
                    }`}
                  >
                    <div
                      className="h-5 w-full"
                      style={{ background: preset.gradient }}
                    />
                    <span className="block truncate px-1.5 py-0.5 text-[10px] text-muted-foreground">
                      {preset.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs font-medium text-danger" role="alert">
              {error}
            </p>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11 sm:h-10"
              onClick={() => setOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" className="h-11 sm:h-10">
              Criar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
