'use client';

import { use, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bookmark,
  BookOpen,
  Check,
  Clock,
  FileText,
  Layers,
  Sparkles,
  StickyNote,
  Trash2,
  Type,
} from 'lucide-react';
import { toast } from 'sonner';
import { AnimatedBackLink } from '@/components/shared/AnimatedBackLink';
import { FormattedDate } from '@/components/shared/FormattedDate';
import { SourceStatusLabel } from '@/components/shared/StatusHelpers';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

export default function SourceDetailPage({
  params,
}: {
  params: Promise<{ sourceId: string }>;
}) {
  const { sourceId } = use(params);
  const router = useRouter();
  const data = useWorkspaceStore((s) => s.data);
  const toggleSourceNotebook = useWorkspaceStore((s) => s.toggleSourceNotebook);
  const toggleSourceAiEnabled = useWorkspaceStore((s) => s.toggleSourceAiEnabled);
  const updateSourceReading = useWorkspaceStore((s) => s.updateSourceReading);
  const deleteSource = useWorkspaceStore((s) => s.deleteSource);
  const createQuickNote = useWorkspaceStore((s) => s.createQuickNote);
  const createDeck = useWorkspaceStore((s) => s.createDeck);
  const addFlashcard = useWorkspaceStore((s) => s.addFlashcard);
  const setActiveContext = useUIStore((s) => s.setActiveContext);
  const setAiDrawerOpen = useUIStore((s) => s.setAiDrawerOpen);

  const [readerFont, setReaderFont] = useState<'sans' | 'serif'>('serif');
  const [readerSize, setReaderSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [selectedQuote, setSelectedQuote] = useState('');
  const readerRef = useRef<HTMLDivElement | null>(null);

  const source = data.sources.find((s) => s.id === sourceId);
  const sourceChunks = useMemo(
    () =>
      data.chunks.filter(
        (c) => c.origin_type === 'source' && c.origin_id === sourceId
      ),
    [data.chunks, sourceId]
  );

  const readingStats = useMemo(() => {
    const text = source?.extracted_text?.trim() || '';
    if (!text) return { words: 0, minutes: 0 };
    const words = text.split(/\s+/).filter(Boolean).length;
    return {
      words,
      minutes: Math.max(1, Math.round(words / 200)),
    };
  }, [source?.extracted_text]);

  if (!source) {
    return (
      <div className="surface-card mx-auto max-w-2xl rounded-2xl p-10 text-center space-y-4">
        <p className="text-sm font-medium text-foreground">
          Fonte não encontrada.
        </p>
        <Link
          href="/library"
          className="inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground"
        >
          Voltar à Biblioteca
        </Link>
      </div>
    );
  }

  const currentProgress = source.reading_progress ?? 0;

  const captureSelection = () => {
    const sel = window.getSelection()?.toString().trim() ?? '';
    if (sel.length >= 6) {
      setSelectedQuote(sel.slice(0, 1200));
    }
  };

  const handleSaveQuoteAsNote = (text: string) => {
    const note = createQuickNote({
      title: `Citação: ${source.title}`,
      color: 'teal',
      initialText: `"${text}"\n\n— Fonte: ${source.title}`,
    });
    setSelectedQuote('');
    toast.success('Citação guardada em Notas rápidas', {
      action: {
        label: 'Abrir nota',
        onClick: () => router.push(`/notes?id=${note.id}`),
      },
    });
  };

  const handleSaveQuoteAsFlashcard = (text: string) => {
    const targetDeck =
      data.decks.find((d) =>
        source.notebook_ids.some((nid) => nid === d.notebook_id)
      ) ??
      data.decks[0] ??
      createDeck({
        title: `Leitura: ${source.title}`,
        notebookId: source.notebook_ids[0] ?? null,
      });

    addFlashcard({
      deckId: targetDeck.id,
      front: `O que destaca este excerto de "${source.title}"?`,
      back: text,
    });
    setSelectedQuote('');
    toast.success(`Flashcard adicionado a "${targetDeck.title}"`, {
      action: {
        label: 'Rever',
        onClick: () => router.push(`/study/flashcards/${targetDeck.id}`),
      },
    });
  };

  const handleBookmarkQuote = (text: string) => {
    updateSourceReading(source.id, { bookmarked_excerpt: text.slice(0, 260) });
    setSelectedQuote('');
    toast.success('Marcador de leitura atualizado');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-7 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AnimatedBackLink href="/library" label="Voltar à Biblioteca" />

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!source.ai_enabled || source.processing_status !== 'ready'}
            onClick={() => {
              setActiveContext({
                mode: 'selected_sources',
                sourceIds: [source.id],
                pageIds: [],
              });
              setAiDrawerOpen(true);
            }}
          >
            <Sparkles className="h-3.5 w-3.5 text-accent-teal" />
            <span>Perguntar à IA</span>
          </Button>

          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => {
              deleteSource(source.id);
              router.push('/library');
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Remover</span>
          </Button>
        </div>
      </div>

      {/* Metadata + Reading Tracker Card */}
      <section className="surface-card rounded-2xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-elevated">
              <FileText className="h-5 w-5 text-accent-teal" />
            </span>
            <div>
              <h1 className="font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {source.title}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="uppercase">{source.source_type}</span>
                <span aria-hidden="true">·</span>
                <SourceStatusLabel status={source.processing_status} />
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {readingStats.words.toLocaleString('pt-PT')} palavras
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  ~{readingStats.minutes} min de leitura
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {sourceChunks.length} excerto(s)
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  <FormattedDate date={source.created_at} pattern="d 'de' MMM yyyy" />
                </span>
              </div>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
            <Switch
              checked={source.ai_enabled}
              onCheckedChange={() => toggleSourceAiEnabled(source.id)}
            />
            <span>Permitir consulta pela IA</span>
          </label>
        </div>

        {/* Reading Progress Bar & Milestones */}
        {source.extracted_text && (
          <div className="rounded-xl bg-surface-elevated/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-medium text-foreground">
                <BookOpen className="h-3.5 w-3.5 text-accent-teal" />
                <span>Progresso de leitura</span>
                <span className="font-mono font-semibold tabular-nums text-accent-teal">
                  {currentProgress}%
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => updateSourceReading(source.id, { reading_progress: pct })}
                    className={cn(
                      'rounded-lg px-2 py-1 text-[11px] font-medium tabular-nums transition-colors',
                      currentProgress >= pct
                        ? 'bg-accent text-accent-foreground'
                        : 'bg-surface text-muted-foreground hover:bg-surface-hover hover:text-foreground'
                    )}
                  >
                    {pct === 100 ? (
                      <span className="inline-flex items-center gap-1">
                        <Check className="h-3 w-3" /> Concluído
                      </span>
                    ) : (
                      `${pct}%`
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
              <div
                className="h-full rounded-full bg-accent-teal transition-[width] duration-300"
                style={{ width: `${currentProgress}%` }}
              />
            </div>

            {source.bookmarked_excerpt && (
              <div className="flex items-start justify-between gap-3 rounded-lg bg-surface p-2.5 text-xs">
                <div className="flex items-start gap-2 min-w-0">
                  <Bookmark className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-teal" />
                  <p className="line-clamp-2 italic text-muted-foreground">
                    &ldquo;{source.bookmarked_excerpt}&rdquo;
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => updateSourceReading(source.id, { bookmarked_excerpt: null })}
                  className="shrink-0 text-[11px] text-muted-foreground hover:text-danger"
                >
                  Limpar
                </button>
              </div>
            )}
          </div>
        )}

        {source.processing_error && (
          <div className="rounded-xl bg-danger/10 p-3.5 text-xs text-danger">
            {source.processing_error}
          </div>
        )}

        <div className="border-t border-border/70 pt-4 space-y-2.5">
          <p className="text-xs font-medium text-muted-foreground">
            Cadernos associados
          </p>
          <div className="flex flex-wrap gap-2.5">
            {data.notebooks.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Nenhum caderno criado ainda.
              </p>
            ) : (
              data.notebooks.map((nb) => {
                const linked = source.notebook_ids.includes(nb.id);
                return (
                  <label
                    key={nb.id}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                      linked
                        ? 'bg-accent text-accent-foreground'
                        : 'bg-surface-elevated text-foreground hover:bg-surface-hover'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={linked}
                      onChange={() => toggleSourceNotebook(source.id, nb.id)}
                    />
                    <span>{nb.title}</span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Reader Mode Canvas */}
      <section className="surface-card rounded-2xl p-5 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3.5">
          <div>
            <h2 className="font-heading text-sm font-semibold text-foreground">
              Modo de leitura
            </h2>
            <p className="text-xs text-muted-foreground">
              Seleciona qualquer excerto abaixo para criar uma Nota rápida, Flashcard ou Marcador.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex h-8 items-center rounded-lg bg-surface-elevated p-0.5 text-xs">
              {(['serif', 'sans'] as const).map((font) => (
                <button
                  key={font}
                  type="button"
                  onClick={() => setReaderFont(font)}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-medium transition-colors',
                    readerFont === font
                      ? 'bg-surface text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {font === 'serif' ? 'Editorial' : 'Sans'}
                </button>
              ))}
            </div>
            <div className="flex h-8 items-center rounded-lg bg-surface-elevated p-0.5 text-xs">
              {(['sm', 'md', 'lg'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setReaderSize(sz)}
                  aria-label={`Tamanho ${sz}`}
                  className={cn(
                    'flex items-center gap-1 rounded-md px-2 py-1 font-medium uppercase transition-colors',
                    readerSize === sz
                      ? 'bg-surface text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Type className="h-3 w-3" />
                  {sz}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Selection Action Bar */}
        {selectedQuote && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-accent p-3 text-xs animate-in fade-in">
            <span className="min-w-0 flex-1 truncate font-medium text-foreground">
              Excerto selecionado: &ldquo;{selectedQuote}&rdquo;
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="xs"
                variant="secondary"
                onClick={() => handleSaveQuoteAsNote(selectedQuote)}
              >
                <StickyNote className="h-3.5 w-3.5 text-accent-teal" />
                <span>Guardar em Nota</span>
              </Button>
              <Button
                type="button"
                size="xs"
                variant="secondary"
                onClick={() => handleSaveQuoteAsFlashcard(selectedQuote)}
              >
                <Layers className="h-3.5 w-3.5 text-accent-teal" />
                <span>Criar Flashcard</span>
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => handleBookmarkQuote(selectedQuote)}
              >
                <Bookmark className="h-3.5 w-3.5" />
                <span>Marcador</span>
              </Button>
            </div>
          </div>
        )}

        {source.extracted_text ? (
          <div
            ref={readerRef}
            onMouseUp={captureSelection}
            onTouchEnd={captureSelection}
            onScroll={(e) => {
              const el = e.currentTarget;
              const maxScroll = el.scrollHeight - el.clientHeight;
              if (maxScroll > 120) {
                const pct = Math.min(100, Math.round((el.scrollTop / maxScroll) * 100));
                if (pct > currentProgress + 10 || pct === 100) {
                  updateSourceReading(source.id, { reading_progress: pct });
                }
              }
            }}
            className={cn(
              'max-h-[560px] overflow-y-auto whitespace-pre-wrap rounded-xl bg-surface-elevated/55 p-6 leading-relaxed text-foreground selection:bg-accent-teal/25',
              readerFont === 'serif' ? 'font-editorial' : 'font-sans',
              readerSize === 'sm'
                ? 'text-sm'
                : readerSize === 'lg'
                  ? 'text-[17px] leading-[1.85]'
                  : 'text-[15px] leading-[1.78]'
            )}
          >
            {source.extracted_text}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Sem texto extraído disponível para esta fonte.
          </p>
        )}
      </section>
    </div>
  );
}
