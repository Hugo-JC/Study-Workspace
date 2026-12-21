'use client';

import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CornerDownLeft,
  PanelRightClose,
  Pin,
  Plus,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { QuickNote, QuickNoteColor, TipTapNode } from '@/types/workspace';

const COLOR_DOT: Record<QuickNoteColor, { dot: string; bg: string; label: string }> = {
  default: { dot: 'bg-muted-foreground/45', bg: 'bg-surface-elevated/60', label: 'Neutro' },
  teal: { dot: 'bg-accent-teal', bg: 'bg-accent-teal/10', label: 'Verde-azulado' },
  amber: { dot: 'bg-warning', bg: 'bg-warning/10', label: 'Âmbar' },
  sky: { dot: 'bg-sky-500', bg: 'bg-sky-500/10', label: 'Azul' },
  rose: { dot: 'bg-rose-500', bg: 'bg-rose-500/10', label: 'Rosa' },
  violet: { dot: 'bg-violet-500', bg: 'bg-violet-500/10', label: 'Violeta' },
};

function plainTextToDoc(text: string): TipTapNode {
  const paras = text.split(/\n{2,}/);
  return {
    type: 'doc',
    content: paras.map((p) =>
      p.length > 0
        ? { type: 'paragraph', content: [{ type: 'text', text: p }] }
        : { type: 'paragraph', content: [] }
    ),
  };
}

function DockNoteCard({
  note,
  expanded,
  onToggle,
  onInsertIntoPage,
}: {
  note: QuickNote;
  expanded: boolean;
  onToggle: () => void;
  onInsertIntoPage: (text: string) => void;
}) {
  const saveQuickNote = useWorkspaceStore((s) => s.saveQuickNote);
  const updateQuickNoteMeta = useWorkspaceStore((s) => s.updateQuickNoteMeta);
  const deleteQuickNote = useWorkspaceStore((s) => s.deleteQuickNote);

  const [titleDraft, setTitleDraft] = useState<string | null>(null);
  const [bodyDraft, setBodyDraft] = useState<string | null>(null);

  const titleVal = titleDraft ?? note.title;
  const bodyVal = bodyDraft ?? note.content_text;
  const colorMeta = COLOR_DOT[note.color] ?? COLOR_DOT.default;

  const commitSave = (nextTitle: string, nextBody: string) => {
    saveQuickNote({
      noteId: note.id,
      title: nextTitle.trim() || 'Nota rápida',
      content_json: plainTextToDoc(nextBody),
    });
  };

  return (
    <div className={cn('rounded-xl transition-colors', colorMeta.bg)}>
      <div className="flex items-center gap-1.5 px-2.5 py-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-label={expanded ? `Recolher ${note.title}` : `Expandir ${note.title}`}
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-hover hover:text-foreground"
        >
          {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </button>

        <span className={cn('h-2 w-2 shrink-0 rounded-full', colorMeta.dot)} aria-hidden="true" />

        <button
          type="button"
          onClick={onToggle}
          className="min-w-0 flex-1 truncate text-left text-xs font-semibold text-foreground"
        >
          {note.title || 'Nota rápida'}
        </button>

        <button
          type="button"
          onClick={() => updateQuickNoteMeta(note.id, { pinned: !note.pinned })}
          aria-label={note.pinned ? 'Desafixar nota' : 'Afixar nota'}
          className={cn(
            'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-surface-hover',
            note.pinned ? 'text-accent-teal' : 'text-muted-foreground'
          )}
        >
          <Pin className={cn('h-3 w-3', note.pinned && 'fill-current')} />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="note-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
            className="overflow-hidden"
          >
            <div className="space-y-2 px-2.5 pb-2.5">
              <input
                type="text"
                value={titleVal}
                aria-label="Título da nota"
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={() => {
                  if (titleDraft !== null) {
                    commitSave(titleDraft, bodyVal);
                    setTitleDraft(null);
                  }
                }}
                placeholder="Título da nota..."
                className="w-full rounded-lg bg-surface/75 px-2.5 py-1.5 text-xs font-medium text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-accent-teal/50"
              />
              <textarea
                value={bodyVal}
                aria-label="Conteúdo da nota"
                rows={4}
                onChange={(e) => setBodyDraft(e.target.value)}
                onBlur={() => {
                  if (bodyDraft !== null) {
                    commitSave(titleVal, bodyDraft);
                    setBodyDraft(null);
                  }
                }}
                placeholder="Anota ideias, dúvidas ou citações rápidas enquanto escreves..."
                className="w-full resize-y rounded-lg bg-surface/75 px-2.5 py-2 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-accent-teal/50"
              />

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-1">
                  {(Object.keys(COLOR_DOT) as QuickNoteColor[]).map((colorKey) => (
                    <button
                      key={colorKey}
                      type="button"
                      aria-label={`Cor ${COLOR_DOT[colorKey].label}`}
                      onClick={() => updateQuickNoteMeta(note.id, { color: colorKey })}
                      className={cn(
                        'h-3.5 w-3.5 rounded-full transition-transform',
                        COLOR_DOT[colorKey].dot,
                        note.color === colorKey ? 'scale-125 ring-1 ring-foreground' : 'opacity-65 hover:opacity-100'
                      )}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  {bodyVal.trim() && (
                    <button
                      type="button"
                      title="Inserir texto desta nota na página"
                      onClick={() => onInsertIntoPage(bodyVal.trim())}
                      className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[10px] font-medium text-accent-teal transition-colors hover:bg-surface-hover"
                    >
                      <CornerDownLeft className="h-3 w-3" />
                      <span>Inserir</span>
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Eliminar nota"
                    onClick={() => {
                      deleteQuickNote(note.id);
                      toast('Nota eliminada');
                    }}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-danger"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PageNotesDockContent({
  pageId,
  onClose,
}: {
  pageId: string;
  onClose: () => void;
}) {
  const quickNotes = useWorkspaceStore((s) => s.data.quickNotes);
  const createQuickNote = useWorkspaceStore((s) => s.createQuickNote);

  const [scope, setScope] = useState<'page' | 'all'>('page');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});

  const notes = useMemo(() => {
    const list = (quickNotes ?? []).filter((n) =>
      scope === 'page' ? n.linked_page_id === pageId : true
    );
    return [...list].sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    );
  }, [quickNotes, scope, pageId]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() && !newBody.trim()) return;
    const created = createQuickNote({
      title: newTitle.trim() || 'Nota de apoio',
      initialText: newBody.trim(),
      color: 'teal',
      linked_page_id: pageId,
    });
    setExpandedMap((prev) => ({ ...prev, [created.id]: true }));
    setNewTitle('');
    setNewBody('');
    setScope('page');
  };

  const handleInsertIntoPage = (text: string) => {
    const ev = new CustomEvent<{ text: string; handled: boolean }>('sw:dictation-insert', {
      detail: { text, handled: false },
    });
    // Temporarily blur any dock input so PageEditor accepts the insert
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    window.dispatchEvent(ev);
    if (ev.detail.handled) {
      toast.success('Texto inserido na página');
    } else {
      void navigator.clipboard?.writeText(text);
      toast('Texto copiado para colar na página');
    }
  };

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <StickyNote className="h-4 w-4 shrink-0 text-accent-teal" aria-hidden="true" />
          <h2 className="truncate font-heading text-sm font-semibold text-foreground">
            Bloco de notas
          </h2>
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {notes.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Recolher bloco de notas"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
        >
          <PanelRightClose className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div role="tablist" aria-label="Filtrar notas" className="grid grid-cols-2 rounded-lg bg-surface-elevated/80 p-0.5 text-[11px]">
        <button
          type="button"
          role="tab"
          aria-selected={scope === 'page'}
          onClick={() => setScope('page')}
          className={cn(
            'h-7 rounded-md font-medium transition-colors',
            scope === 'page' ? 'bg-surface text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          Desta página
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={scope === 'all'}
          onClick={() => setScope('all')}
          className={cn(
            'h-7 rounded-md font-medium transition-colors',
            scope === 'all' ? 'bg-surface text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          Todas
        </button>
      </div>

      {/* Quick composer */}
      <form onSubmit={handleAdd} className="space-y-2 rounded-xl bg-surface-elevated/55 p-2.5">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Nova nota rápida..."
          aria-label="Título da nova nota"
          className="w-full bg-transparent text-xs font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        <textarea
          rows={2}
          value={newBody}
          onChange={(e) => setNewBody(e.target.value)}
          placeholder="Apontamento, dúvida ou lembrete..."
          aria-label="Texto da nova nota"
          className="w-full resize-none bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        <div className="flex justify-end">
          <Button type="submit" size="xs" disabled={!newTitle.trim() && !newBody.trim()}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Adicionar</span>
          </Button>
        </div>
      </form>

      {/* Expandable list of note blocks */}
      <div className="flex-1 space-y-2 overflow-y-auto pr-0.5">
        {notes.length === 0 ? (
          <p className="rounded-xl bg-surface-elevated/40 px-3 py-6 text-center text-xs text-muted-foreground">
            {scope === 'page'
              ? 'Ainda sem notas junto a esta página. Cria uma acima para anotar ideias sem sair do texto.'
              : 'Nenhuma nota rápida criada ainda.'}
          </p>
        ) : (
          notes.map((note, idx) => (
            <DockNoteCard
              key={note.id}
              note={note}
              expanded={expandedMap[note.id] ?? idx === 0}
              onToggle={() =>
                setExpandedMap((prev) => ({
                  ...prev,
                  [note.id]: !(prev[note.id] ?? idx === 0),
                }))
              }
              onInsertIntoPage={handleInsertIntoPage}
            />
          ))
        )}
      </div>
    </div>
  );
}

export function PageNotesDock({
  pageId,
  open,
  onOpenChange,
}: {
  pageId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <>
      {/* Desktop expandable side block */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.aside
            key="desktop-page-notes-dock"
            initial={{ opacity: 0, width: 0, marginLeft: 0 }}
            animate={{ opacity: 1, width: 312, marginLeft: 24 }}
            exit={{ opacity: 0, width: 0, marginLeft: 0 }}
            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
            aria-label="Bloco de notas da página"
            className="hidden shrink-0 overflow-hidden lg:block"
          >
            <div className="surface-card sticky top-4 flex h-[calc(100dvh-7.5rem)] w-[312px] flex-col rounded-2xl p-3.5">
              <PageNotesDockContent pageId={pageId} onClose={() => onOpenChange(false)} />
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Mobile / tablet sheet */}
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" showCloseButton={false} className="w-[340px] max-w-[92vw] p-4 lg:hidden">
          <SheetTitle className="sr-only">Bloco de notas da página</SheetTitle>
          <PageNotesDockContent pageId={pageId} onClose={() => onOpenChange(false)} />
        </SheetContent>
      </Sheet>
    </>
  );
}
