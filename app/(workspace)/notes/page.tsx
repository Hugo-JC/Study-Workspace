'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  BookPlus,
  Check,
  Download,
  Layers,
  Loader2,
  Pin,
  PinOff,
  Plus,
  Search,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { FormattedDate } from '@/components/shared/FormattedDate';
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
import { OptionSelect } from '@/components/ui/option-select';
import { PageEditor } from '@/features/editor/PageEditor';
import { tiptapJsonToMarkdown } from '@/lib/documents/chunking';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { QuickNoteColor } from '@/types/workspace';

const NOTE_COLORS: Array<{
  id: QuickNoteColor;
  label: string;
  dot: string;
  tint: string;
}> = [
  { id: 'default', label: 'Neutro', dot: 'bg-muted-foreground/50', tint: '' },
  { id: 'teal', label: 'Verde-água', dot: 'bg-accent-teal', tint: 'bg-accent-teal/[0.06]' },
  { id: 'amber', label: 'Âmbar', dot: 'bg-amber-400', tint: 'bg-amber-400/[0.07]' },
  { id: 'sky', label: 'Azul', dot: 'bg-sky-400', tint: 'bg-sky-400/[0.07]' },
  { id: 'rose', label: 'Rosa', dot: 'bg-rose-400', tint: 'bg-rose-400/[0.07]' },
  { id: 'violet', label: 'Violeta', dot: 'bg-violet-400', tint: 'bg-violet-400/[0.07]' },
];

function getColorMeta(color: QuickNoteColor) {
  return NOTE_COLORS.find((c) => c.id === color) ?? NOTE_COLORS[0];
}

function NotesWorkspaceInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const noteParam = searchParams.get('id');

  const data = useWorkspaceStore((s) => s.data);
  const createQuickNote = useWorkspaceStore((s) => s.createQuickNote);
  const saveQuickNote = useWorkspaceStore((s) => s.saveQuickNote);
  const updateQuickNoteMeta = useWorkspaceStore((s) => s.updateQuickNoteMeta);
  const deleteQuickNote = useWorkspaceStore((s) => s.deleteQuickNote);
  const promoteQuickNoteToPage = useWorkspaceStore((s) => s.promoteQuickNoteToPage);
  const createDeck = useWorkspaceStore((s) => s.createDeck);
  const addFlashcard = useWorkspaceStore((s) => s.addFlashcard);

  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(noteParam);
  const [mobileShowEditor, setMobileShowEditor] = useState(Boolean(noteParam));
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [titleDraft, setTitleDraft] = useState<{ noteId: string; value: string } | null>(null);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [promoteNotebookId, setPromoteNotebookId] = useState('');
  const [cardsBusy, setCardsBusy] = useState(false);

  const sortedNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.quickNotes]
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.content_text.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
      )
      .sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) ||
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
  }, [data.quickNotes, search]);

  const activeNote = useMemo(() => {
    if (selectedId) {
      const match = data.quickNotes.find((n) => n.id === selectedId);
      if (match) return match;
    }
    return sortedNotes[0] ?? null;
  }, [data.quickNotes, selectedId, sortedNotes]);

  const titleValue =
    activeNote && titleDraft && titleDraft.noteId === activeNote.id
      ? titleDraft.value
      : activeNote?.title ?? '';

  useEffect(() => {
    if (!activeNote) return;
    const trimmed = titleValue.trim();
    if (!trimmed || trimmed === activeNote.title) return;
    const timer = setTimeout(() => {
      const updated = saveQuickNote({ noteId: activeNote.id, title: trimmed });
      setSaveStatus(updated ? 'saved' : 'error');
    }, 550);
    return () => clearTimeout(timer);
  }, [activeNote, titleValue, saveQuickNote]);

  const handleCreateNote = (color: QuickNoteColor = 'default') => {
    const created = createQuickNote({ title: 'Nota rápida', color });
    setSelectedId(created.id);
    setMobileShowEditor(true);
    setSaveStatus('idle');
    router.replace(`/notes?id=${created.id}`);
  };

  const handleSelectNote = (id: string) => {
    setSelectedId(id);
    setMobileShowEditor(true);
    setSaveStatus('idle');
    router.replace(`/notes?id=${id}`);
  };

  const handleExportMarkdown = () => {
    if (!activeNote) return;
    const md = `# ${activeNote.title}\n\n${tiptapJsonToMarkdown(activeNote.content_json)}`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeNote.title.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'nota'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGenerateFlashcards = async () => {
    if (!activeNote || cardsBusy) return;
    if (activeNote.content_text.trim().length < 30) {
      toast.error('Escreve pelo menos algumas linhas na nota antes de gerar flashcards.');
      return;
    }
    setCardsBusy(true);
    try {
      const res = await fetch('/api/study/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'flashcards',
          title: activeNote.title,
          sourceText: activeNote.content_text.slice(0, 18000),
          count: 4,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Não foi possível gerar cartões.');
      const deck = createDeck({
        title: `Flashcards: ${activeNote.title}`,
        description: 'Gerado a partir de uma Nota rápida',
      });
      for (const fc of json.flashcards || []) {
        if (fc.front && fc.back) {
          addFlashcard({ deckId: deck.id, front: fc.front, back: fc.back });
        }
      }
      toast.success('Deck de flashcards criado', {
        action: {
          label: 'Abrir',
          onClick: () => router.push(`/study/flashcards/${deck.id}`),
        },
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao gerar flashcards.');
    } finally {
      setCardsBusy(false);
    }
  };

  const activeNotebooks = useMemo(
    () => data.notebooks.filter((n) => !n.archived_at),
    [data.notebooks]
  );

  const handlePromote = () => {
    if (!activeNote) return;
    const targetNbId = promoteNotebookId || activeNotebooks[0]?.id;
    if (!targetNbId) {
      toast.error('Cria primeiro um caderno para mover esta nota.');
      return;
    }
    const createdPage = promoteQuickNoteToPage(activeNote.id, targetNbId);
    if (createdPage) {
      setPromoteOpen(false);
      toast.success('Nota copiada como página no caderno', {
        action: {
          label: 'Abrir página',
          onClick: () => router.push(`/pages/${createdPage.id}`),
        },
      });
    }
  };

  const wordCount = activeNote?.content_text.trim()
    ? activeNote.content_text.trim().split(/\s+/).length
    : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
      className="mx-auto max-w-6xl space-y-5 pb-10"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <StickyNote className="h-5 w-5 text-accent-teal" aria-hidden="true" />
            <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Notas rápidas
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Blocos leves de uma página para ideias, citações e rascunhos imediatos, sem precisar de caderno.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={() => handleCreateNote()}
          className="self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nova nota</span>
        </Button>
      </div>

      {data.quickNotes.length === 0 ? (
        <div className="surface-card flex flex-col items-center gap-4 rounded-2xl px-6 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-elevated text-accent-teal">
            <StickyNote className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="font-heading text-base font-semibold text-foreground">
              Ainda não tens notas rápidas
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              Usa as Notas para apontamentos soltos de uma só página, listas de tarefas ou excertos de leitura. Quando quiseres, converte qualquer nota numa página de caderno.
            </p>
          </div>
          <Button type="button" size="sm" onClick={() => handleCreateNote()}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Criar primeira nota</span>
          </Button>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[290px_1fr]">
          {/* Notes list panel */}
          <aside
            className={cn(
              'surface-card flex flex-col gap-3 rounded-2xl p-3.5 lg:max-h-[calc(100dvh-13rem)]',
              mobileShowEditor && 'hidden lg:flex'
            )}
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Procurar notas..."
                aria-label="Procurar notas rápidas"
                className="h-9 pl-8 pr-8 text-xs"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Limpar pesquisa"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto pr-0.5">
              {sortedNotes.length === 0 ? (
                <p className="px-2 py-8 text-center text-xs text-muted-foreground">
                  Nenhuma nota corresponde à pesquisa.
                </p>
              ) : (
                sortedNotes.map((note) => {
                  const isActive = activeNote?.id === note.id;
                  const meta = getColorMeta(note.color);
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => handleSelectNote(note.id)}
                      className={cn(
                        'w-full rounded-xl p-3 text-left transition-[background-color,transform] duration-150 active:scale-[0.99]',
                        isActive
                          ? 'bg-sidebar-accent ring-1 ring-accent-teal/40'
                          : cn('hover:bg-surface-hover/70', meta.tint)
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className={cn('h-2 w-2 shrink-0 rounded-full', meta.dot)} />
                          <span className="truncate text-sm font-medium text-foreground">
                            {note.title || 'Nota rápida'}
                          </span>
                        </div>
                        {note.pinned && (
                          <Pin className="h-3 w-3 shrink-0 text-accent-teal" aria-label="Fixada" />
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {note.content_text.trim() || 'Nota em branco…'}
                      </p>
                      <p className="mt-1.5 text-[11px] tabular-nums text-muted-foreground/80">
                        <FormattedDate date={note.updated_at} pattern="d MMM, HH:mm" />
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Single-page note editor */}
          {activeNote && (
            <section
              className={cn(
                'surface-card flex flex-col gap-5 rounded-2xl p-5 sm:p-7',
                getColorMeta(activeNote.color).tint,
                !mobileShowEditor && 'hidden lg:flex'
              )}
            >
              {/* Top utility bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMobileShowEditor(false)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground hover:bg-surface-hover hover:text-foreground lg:hidden"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Todas</span>
                  </button>

                  {/* Color swatches */}
                  <div className="flex items-center gap-1.5" role="group" aria-label="Cor da nota">
                    {NOTE_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => updateQuickNoteMeta(activeNote.id, { color: c.id })}
                        title={c.label}
                        aria-label={`Cor ${c.label}`}
                        aria-pressed={activeNote.color === c.id}
                        className={cn(
                          'h-4 w-4 rounded-full transition-transform duration-150',
                          c.dot,
                          activeNote.color === c.id
                            ? 'scale-125 ring-2 ring-foreground ring-offset-2 ring-offset-surface'
                            : 'opacity-70 hover:scale-110 hover:opacity-100'
                        )}
                      />
                    ))}
                  </div>

                  <span aria-live="polite" className="ml-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
                    {saveStatus === 'saving' && (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin text-accent-teal" />
                        <span>A guardar…</span>
                      </>
                    )}
                    {saveStatus === 'saved' && (
                      <>
                        <Check className="h-3 w-3 text-success" />
                        <span>Guardada</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() =>
                      updateQuickNoteMeta(activeNote.id, { pinned: !activeNote.pinned })
                    }
                    aria-pressed={activeNote.pinned}
                  >
                    {activeNote.pinned ? (
                      <PinOff className="h-3.5 w-3.5 text-accent-teal" />
                    ) : (
                      <Pin className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">
                      {activeNote.pinned ? 'Desafixar' : 'Fixar'}
                    </span>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    disabled={cardsBusy}
                    onClick={() => void handleGenerateFlashcards()}
                  >
                    {cardsBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-teal" />
                    ) : (
                      <Layers className="h-3.5 w-3.5 text-accent-teal" />
                    )}
                    <span className="hidden sm:inline">Flashcards</span>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      setPromoteNotebookId(activeNotebooks[0]?.id ?? '');
                      setPromoteOpen(true);
                    }}
                  >
                    <BookPlus className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Mover p/ caderno</span>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={handleExportMarkdown}
                    aria-label="Exportar nota em Markdown"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      const deletedTitle = activeNote.title;
                      deleteQuickNote(activeNote.id);
                      setSelectedId(null);
                      setMobileShowEditor(false);
                      toast.success(`"${deletedTitle}" eliminada`);
                    }}
                    aria-label="Eliminar nota"
                    className="text-muted-foreground hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {/* Single-page Title */}
              <input
                type="text"
                value={titleValue}
                onChange={(e) => {
                  setTitleDraft({ noteId: activeNote.id, value: e.target.value });
                  if (e.target.value.trim()) setSaveStatus('saving');
                }}
                onBlur={() => {
                  if (titleValue.trim() && titleValue.trim() !== activeNote.title) {
                    saveQuickNote({ noteId: activeNote.id, title: titleValue.trim() });
                    setSaveStatus('saved');
                  }
                }}
                placeholder="Título da nota…"
                aria-label="Título da nota"
                className="w-full bg-transparent font-heading text-2xl font-bold tracking-tight text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-3xl"
              />

              {/* Single-page TipTap Editor */}
              <PageEditor
                key={activeNote.id}
                pageId={activeNote.id}
                pageTitle={activeNote.title}
                initialContent={activeNote.content_json}
                version={1}
                onSave={(json) => {
                  const saved = saveQuickNote({ noteId: activeNote.id, content_json: json });
                  return { ok: Boolean(saved) };
                }}
                onSaveStatusChange={setSaveStatus}
              />

              <div className="flex items-center justify-between border-t border-border/60 pt-3 text-[11px] tabular-nums text-muted-foreground">
                <span>
                  {wordCount} {wordCount === 1 ? 'palavra' : 'palavras'} · Nota de página única
                </span>
                <span>
                  Usa <kbd className="font-mono">/</kbd> para listas, tarefas ou citações
                </span>
              </div>
            </section>
          )}
        </div>
      )}

      {/* Promote Quick Note into a Notebook Page */}
      <Dialog open={promoteOpen} onOpenChange={setPromoteOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Guardar nota num caderno</DialogTitle>
            <DialogDescription>
              Cria uma página completa dentro de um dos teus cadernos com o conteúdo desta nota.
            </DialogDescription>
          </DialogHeader>
          {activeNotebooks.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Ainda não tens cadernos criados. Cria primeiro um caderno para organizar páginas.
            </p>
          ) : (
            <div className="space-y-2">
              <label htmlFor="promote-nb-select" className="block text-xs font-medium text-muted-foreground">
                Caderno de destino
              </label>
              <OptionSelect
                id="promote-nb-select"
                value={promoteNotebookId || activeNotebooks[0]?.id || ''}
                onValueChange={setPromoteNotebookId}
                className="w-full"
              >
                {activeNotebooks.map((nb) => (
                  <option key={nb.id} value={nb.id}>
                    {nb.title}
                  </option>
                ))}
              </OptionSelect>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPromoteOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={activeNotebooks.length === 0}
              onClick={handlePromote}
            >
              Criar página no caderno
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}

export default function NotesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl py-12">
          <div className="h-64 animate-pulse rounded-2xl bg-surface-elevated/60" />
        </div>
      }
    >
      <NotesWorkspaceInner />
    </Suspense>
  );
}
