'use client';

import { use, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatedBackLink } from '@/components/shared/AnimatedBackLink';
import { FormattedDate } from '@/components/shared/FormattedDate';
import {
  Check,
  Download,
  FilePlus,
  FileText,
  GraduationCap,
  History,
  Image as ImageIcon,
  Layers,
  ListTree,
  Loader2,
  Maximize2,
  Mic,
  Minimize2,
  RotateCcw,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Star,
  StickyNote,
  Tag,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  isNotebookLockedForSession,
  UnlockNotebookScreen,
} from '@/components/notebooks/NotebookLockDialogs';
import { Button } from '@/components/ui/button';
import { DocumentOutlineMinimap } from '@/features/editor/DocumentOutlineMinimap';
import { PageEditor } from '@/features/editor/PageEditor';
import { PageNotesDock } from '@/features/editor/PageNotesDock';
import {
  computeDocumentStats,
  COVER_PRESETS,
  extractHeadingsFromTipTap,
  getCoverGradient,
  PAGE_EMOJI_ICONS,
  type DocumentStats,
  type OutlineHeading,
} from '@/lib/customization/presets';
import { tiptapJsonToMarkdown } from '@/lib/documents/chunking';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type {
  LearningStatus,
  PageFontStyle,
  PageReadingWidth,
} from '@/types/workspace';
import { OptionSelect } from '@/components/ui/option-select';
import { ShareItemButton } from '@/components/projects/ShareItemButton';
import { pageToMarkdown } from '@/lib/projects/markdown';

export default function PageDetailRoute({
  params,
}: {
  params: Promise<{ pageId: string }>;
}) {
  const { pageId } = use(params);
  const router = useRouter();
  const data = useWorkspaceStore((s) => s.data);
  const hydrated = useWorkspaceStore((s) => s.hydrated);
  const setLastVisitedPage = useWorkspaceStore((s) => s.setLastVisitedPage);
  const savePageContent = useWorkspaceStore((s) => s.savePageContent);
  const restorePageSnapshot = useWorkspaceStore((s) => s.restorePageSnapshot);
  const updatePageMeta = useWorkspaceStore((s) => s.updatePageMeta);
  const createPage = useWorkspaceStore((s) => s.createPage);
  const createDeck = useWorkspaceStore((s) => s.createDeck);
  const addFlashcard = useWorkspaceStore((s) => s.addFlashcard);
  const createQuiz = useWorkspaceStore((s) => s.createQuiz);

  const setActiveContext = useUIStore((s) => s.setActiveContext);
  const setAiDrawerOpen = useUIStore((s) => s.setAiDrawerOpen);
  const unlockedNotebookIds = useUIStore((s) => s.unlockedNotebookIds);
  const toggleVoiceDictation = useUIStore((s) => s.toggleVoiceDictation);
  const voiceDictationOpen = useUIStore((s) => s.voiceDictationOpen);

  const page = data.pages.find((p) => p.id === pageId);
  const notebook = page
    ? data.notebooks.find((n) => n.id === page.notebook_id)
    : null;
  const subpages = useMemo(
    () => data.pages.filter((p) => p.parent_page_id === pageId),
    [data.pages, pageId]
  );

  const editorWrapRef = useRef<HTMLDivElement | null>(null);
  const [titleDraft, setTitleDraft] = useState<{
    pageId: string;
    value: string;
  } | null>(null);
  const titleInput =
    titleDraft && titleDraft.pageId === pageId
      ? titleDraft.value
      : page?.title || '';
  const [saveStatus, setSaveStatus] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle');
  const [newTag, setNewTag] = useState('');
  const [studyBusy, setStudyBusy] = useState<'flashcards' | 'quiz' | null>(null);
  const [studyDraftError, setStudyDraftError] = useState<string | null>(null);

  // Page appearance & reading comfort popovers
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [stylePopoverOpen, setStylePopoverOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [notesDockOpen, setNotesDockOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [restoreNonce, setRestoreNonce] = useState(0);
  const [mobileOutlineOpen, setMobileOutlineOpen] = useState(false);

  // Live outline & document stats
  const [outlineHeadings, setOutlineHeadings] = useState<OutlineHeading[]>(() =>
    page ? extractHeadingsFromTipTap(page.content_json) : []
  );
  const [docStats, setDocStats] = useState<DocumentStats>(() =>
    page ? computeDocumentStats(page.content_text) : { words: 0, characters: 0, readingMinutes: 0 }
  );

  useEffect(() => {
    if (hydrated && page) {
      setLastVisitedPage(page.id);
    }
  }, [page, hydrated, setLastVisitedPage]);

  useEffect(() => {
    if (!hydrated || !page) return;
    const trimmed = titleInput.trim();
    if (!trimmed || trimmed === page.title) return;
    const timer = setTimeout(() => {
      const res = savePageContent({
        pageId: page.id,
        title: trimmed,
        expectedVersion: page.version,
      });
      setSaveStatus(res.ok ? 'saved' : 'error');
    }, 600);
    return () => clearTimeout(timer);
  }, [hydrated, titleInput, page, savePageContent]);

  if (!page) {
    return (
      <div className="surface-card mx-auto max-w-2xl rounded-2xl p-10 text-center space-y-4">
        <h1 className="font-heading text-base font-semibold text-foreground">
          Página não encontrada.
        </h1>
        <Link
          href="/notebooks"
          className="inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground"
        >
          Explorar cadernos
        </Link>
      </div>
    );
  }

  if (notebook && isNotebookLockedForSession(notebook, unlockedNotebookIds)) {
    return <UnlockNotebookScreen notebook={notebook} />;
  }

  const pageNotesCount = (data.quickNotes ?? []).filter((n) => n.linked_page_id === page.id).length;
  const snapshots = page.history ?? [];

  const coverGradient = getCoverGradient(page.cover);
  const fontStyle: PageFontStyle = page.font_style ?? 'sans';
  const readingWidth: PageReadingWidth = page.reading_width ?? 'comfortable';
  const containerMaxWidth =
    readingWidth === 'wide' ? 'max-w-[980px]' : 'max-w-[740px]';

  const handleTitleBlur = () => {
    if (titleInput.trim() && titleInput.trim() !== page.title) {
      setSaveStatus('saving');
      const res = savePageContent({
        pageId: page.id,
        title: titleInput.trim(),
        expectedVersion: page.version,
      });
      setSaveStatus(res.ok ? 'saved' : 'error');
    }
  };

  const handleExportMarkdown = () => {
    const md = `# ${page.title}\n\n${tiptapJsonToMarkdown(page.content_json)}`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${page.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTag.trim().toLowerCase();
    if (!cleaned || page.tags.includes(cleaned)) {
      setNewTag('');
      return;
    }
    updatePageMeta(page.id, { tags: [...page.tags, cleaned] });
    setNewTag('');
  };

  const handleQuickGenerateStudy = async (kind: 'flashcards' | 'quiz') => {
    if (studyBusy) return;
    setStudyDraftError(null);
    if (page.content_text.trim().length < 30) {
      setStudyDraftError(
        'Escreve pelo menos algumas linhas de notas antes de gerar flashcards ou quiz.'
      );
      return;
    }
    setStudyBusy(kind);
    try {
      const res = await fetch('/api/study/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          title: page.title,
          sourceText: page.content_text,
          count: 4,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro na geração.');

      if (kind === 'flashcards') {
        const deck = createDeck({
          title: `Flashcards: ${page.title}`,
          description: `Gerado da página ${page.title}`,
          notebookId: page.notebook_id,
        });
        (json.flashcards || []).forEach((fc: { front: string; back: string }) => {
          addFlashcard({
            deckId: deck.id,
            front: fc.front,
            back: fc.back,
            sourcePageId: page.id,
          });
        });
        router.push(`/study/flashcards/${deck.id}`);
      } else {
        const quiz = createQuiz({
          title: `Quiz: ${page.title}`,
          notebookId: page.notebook_id,
          sourceRefs: [{ type: 'page', id: page.id, title: page.title }],
          questions: json.questions || [],
        });
        router.push(`/study/quizzes/${quiz.id}`);
      }
    } catch (err) {
      setStudyDraftError(
        err instanceof Error ? err.message : 'Erro ao gerar material de estudo.'
      );
    } finally {
      setStudyBusy(null);
    }
  };

  return (
    <div className="relative pb-24">
      {/* Optional Notion-style Soft Cover Banner */}
      {coverGradient && (
        <div
          className="group relative -mx-4 -mt-5 mb-5 h-24 sm:-mx-8 sm:-mt-7 sm:mb-6 sm:h-40 lg:-mx-12"
          style={{ background: coverGradient }}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-background/85" />
          <div className="absolute right-3 bottom-2.5 flex items-center gap-1.5 opacity-100 transition-opacity sm:right-6 sm:bottom-3 md:opacity-0 md:group-hover:opacity-100">
            <button
              type="button"
              onClick={() => {
                setCoverPickerOpen((v) => !v);
                setIconPickerOpen(false);
                setStylePopoverOpen(false);
              }}
              className="surface-float min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 hover:bg-surface-hover active:scale-95"
            >
              Alterar capa
            </button>
            <button
              type="button"
              onClick={() => updatePageMeta(page.id, { cover: null })}
              className="surface-float min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-medium text-muted-foreground transition-[color,transform] duration-150 hover:text-danger active:scale-95"
            >
              Remover
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-[1360px] items-start justify-center">
        <div
          ref={editorWrapRef}
          className={`min-w-0 flex-1 ${containerMaxWidth} space-y-6 transition-[max-width] duration-200`}
        >
        {/* Top Action & Save Status Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0 max-w-[55%] sm:max-w-none">
            {notebook && (
              <AnimatedBackLink
                href={`/notebooks/${notebook.id}`}
                label={notebook.title}
                className="max-w-full [&>span]:truncate"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
            <span
              aria-live="polite"
              className="mr-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground"
            >
              {saveStatus === 'saving' && (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-teal" />
                  <span className="hidden sm:inline">A guardar…</span>
                </>
              )}
              {saveStatus === 'saved' && (
                <>
                  <Check className="h-3.5 w-3.5 text-success" />
                  <span className="hidden sm:inline">Guardado</span>
                </>
              )}
              {saveStatus === 'error' && (
                <span className="text-danger">Erro</span>
              )}
            </span>

            <ShareItemButton
              variant="ghost"
              kind="page"
              title={page.title || 'Sem título'}
              icon={page.icon && page.icon.length <= 4 ? page.icon : '📄'}
              getContent={() => pageToMarkdown(useWorkspaceStore.getState().data.pages.find((p) => p.id === page.id) ?? page)}
            />

            {outlineHeadings.length >= 2 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setMobileOutlineOpen(true)}
                aria-label="Abrir índice da página"
                className="xl:hidden"
              >
                <ListTree className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Índice</span>
              </Button>
            )}

            {/* Reading Preferences Popover Button */}
            <div className="relative">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStylePopoverOpen((v) => !v);
                  setIconPickerOpen(false);
                  setCoverPickerOpen(false);
                }}
                aria-label="Estilo e largura de leitura"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Leitura</span>
              </Button>

              {stylePopoverOpen && (
                <div className="surface-float fixed inset-x-3 top-14 z-30 rounded-2xl p-4 space-y-3.5 text-xs sm:absolute sm:inset-x-auto sm:right-0 sm:top-10 sm:w-64 sm:p-3.5">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Tipografia de leitura
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'sans', label: 'Sans', cls: 'font-sans' },
                          { id: 'serif', label: 'Serif', cls: 'font-editorial' },
                          { id: 'mono', label: 'Mono', cls: 'font-mono' },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => updatePageMeta(page.id, { font_style: f.id })}
                          className={`min-h-[38px] rounded-lg py-1.5 text-center transition-all duration-150 ${f.cls} ${
                            fontStyle === f.id
                              ? 'bg-accent text-accent-foreground font-semibold ring-1 ring-accent-teal/50'
                              : 'bg-surface-elevated/60 text-foreground hover:bg-surface-hover'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Largura da página
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'comfortable', label: 'Conforto' },
                          { id: 'wide', label: 'Larga' },
                        ] as const
                      ).map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => updatePageMeta(page.id, { reading_width: w.id })}
                          className={`min-h-[38px] rounded-lg py-1.5 text-center transition-all duration-150 ${
                            readingWidth === w.id
                              ? 'bg-accent text-accent-foreground font-semibold ring-1 ring-accent-teal/50'
                              : 'bg-surface-elevated/60 text-foreground hover:bg-surface-hover'
                          }`}
                        >
                          {w.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <Button
              type="button"
              variant={voiceDictationOpen ? 'teal' : 'ghost'}
              size="sm"
              onClick={toggleVoiceDictation}
              aria-pressed={voiceDictationOpen}
              aria-label="Ditado por voz (Ctrl+U)"
              title="Ditar com voz e auto-correção (Ctrl+U)"
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Ditar</span>
            </Button>

            <Button
              type="button"
              variant={notesDockOpen ? 'teal' : 'ghost'}
              size="sm"
              onClick={() => setNotesDockOpen((v) => !v)}
              aria-pressed={notesDockOpen}
              aria-label="Abrir ou recolher bloco de notas"
            >
              <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Notas</span>
              {pageNotesCount > 0 && (
                <span className="text-[11px] tabular-nums opacity-80">{pageNotesCount}</span>
              )}
            </Button>

            {/* Version History Popover */}
            <div className="relative">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setHistoryOpen((v) => !v);
                  setStylePopoverOpen(false);
                }}
                aria-label="Histórico de versões"
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Histórico</span>
              </Button>
              {historyOpen && (
                <div className="surface-float fixed inset-x-3 top-14 z-30 max-h-80 overflow-y-auto rounded-2xl p-3.5 space-y-2.5 text-xs sm:absolute sm:inset-x-auto sm:right-0 sm:top-10 sm:w-72">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground">Versões guardadas</span>
                    <button
                      type="button"
                      onClick={() => setHistoryOpen(false)}
                      aria-label="Fechar histórico"
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {snapshots.length === 0 ? (
                    <p className="py-3 text-muted-foreground">
                      As versões anteriores são guardadas automaticamente à medida que escreves.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {snapshots.map((snap) => (
                        <li
                          key={snap.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-surface-elevated/70 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">{snap.title}</p>
                            <p className="text-[10px] tabular-nums text-muted-foreground">
                              <FormattedDate date={snap.saved_at} pattern="d MMM, HH:mm" /> · {snap.word_count} pal.
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() => {
                              const restored = restorePageSnapshot(page.id, snap.id);
                              if (restored) {
                                setTitleDraft({ pageId: page.id, value: restored.title });
                                setRestoreNonce((n) => n + 1);
                                setHistoryOpen(false);
                                toast.success('Versão restaurada!');
                              }
                            }}
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Restaurar</span>
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setFocusMode((v) => !v)}
              aria-pressed={focusMode}
              aria-label={focusMode ? 'Sair do modo foco' : 'Modo foco'}
              className="hidden sm:inline-flex"
            >
              {focusMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleExportMarkdown}
              aria-label="Exportar página em Markdown"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">.md</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setActiveContext({
                  mode: 'page',
                  pageId: page.id,
                  notebookId: page.notebook_id,
                });
                setAiDrawerOpen(true);
              }}
            >
              <Sparkles className="h-3.5 w-3.5 text-accent-teal" aria-hidden="true" />
              <span className="hidden sm:inline">IA</span>
            </Button>
          </div>
        </div>

        {/* Document Header with Hover Notion Actions (Add Icon / Add Cover) */}
        <div className="group/header space-y-3 pt-2">
          {/* Page Icon + Hover Action Bar */}
          <div className="relative flex flex-wrap items-center gap-2">
            {page.icon && (
              <button
                type="button"
                onClick={() => {
                  setIconPickerOpen((v) => !v);
                  setCoverPickerOpen(false);
                }}
                aria-label="Alterar ícone da página"
                className="surface-card -mt-1 flex h-12 w-12 items-center justify-center rounded-2xl text-2xl transition-[background-color,transform] duration-150 hover:bg-surface-hover active:scale-95"
              >
                {page.icon}
              </button>
            )}

            <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground opacity-90 transition-opacity md:opacity-65 md:group-hover/header:opacity-100">
              {!page.icon && (
                <button
                  type="button"
                  onClick={() => {
                    setIconPickerOpen((v) => !v);
                    setCoverPickerOpen(false);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 transition-colors hover:bg-surface-hover hover:text-foreground"
                >
                  <Smile className="h-3.5 w-3.5" />
                  <span>Adicionar ícone</span>
                </button>
              )}
              {!coverGradient && (
                <button
                  type="button"
                  onClick={() => {
                    setCoverPickerOpen((v) => !v);
                    setIconPickerOpen(false);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 transition-colors hover:bg-surface-hover hover:text-foreground"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Adicionar capa</span>
                </button>
              )}
            </div>

            {/* Icon Picker Popover */}
            {iconPickerOpen && (
              <div className="surface-float fixed inset-x-3 top-20 z-30 rounded-2xl p-3.5 space-y-2.5 sm:absolute sm:inset-x-auto sm:left-0 sm:top-12 sm:w-64 sm:p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-muted-foreground">
                    Ícone da página
                  </span>
                  <div className="flex items-center gap-2">
                    {page.icon && (
                      <button
                        type="button"
                        onClick={() => {
                          updatePageMeta(page.id, { icon: null });
                          setIconPickerOpen(false);
                        }}
                        className="text-[11px] text-muted-foreground hover:text-danger"
                      >
                        Remover
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIconPickerOpen(false)}
                      aria-label="Fechar seletor de ícone"
                      className="sm:hidden text-muted-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {PAGE_EMOJI_ICONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        updatePageMeta(page.id, { icon: emoji });
                        setIconPickerOpen(false);
                      }}
                      className={`flex h-10 sm:h-9 items-center justify-center rounded-lg text-lg transition-all duration-150 hover:bg-surface-hover ${
                        page.icon === emoji ? 'bg-accent ring-2 ring-accent-teal' : ''
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Cover Picker Popover */}
            {coverPickerOpen && (
              <div className="surface-float fixed inset-x-3 top-20 z-30 rounded-2xl p-3.5 space-y-2.5 sm:absolute sm:inset-x-auto sm:left-0 sm:top-12 sm:w-72 sm:p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-muted-foreground">
                    Capa editorial
                  </span>
                  <div className="flex items-center gap-2">
                    {page.cover && (
                      <button
                        type="button"
                        onClick={() => {
                          updatePageMeta(page.id, { cover: null });
                          setCoverPickerOpen(false);
                        }}
                        className="text-[11px] text-muted-foreground hover:text-danger"
                      >
                        Sem capa
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setCoverPickerOpen(false)}
                      aria-label="Fechar seletor de capa"
                      className="sm:hidden text-muted-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {COVER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        updatePageMeta(page.id, { cover: preset.id });
                        setCoverPickerOpen(false);
                      }}
                      className={`group overflow-hidden rounded-xl bg-surface-elevated/60 text-left transition-all duration-150 ${
                        page.cover === preset.id
                          ? 'ring-2 ring-accent-teal'
                          : 'hover:bg-surface-hover'
                      }`}
                    >
                      <div
                        className="h-10 sm:h-9 w-full"
                        style={{ background: preset.gradient }}
                      />
                      <span className="block truncate px-2 py-1.5 text-[11px] text-foreground">
                        {preset.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Document Title */}
          <input
            type="text"
            value={titleInput}
            onChange={(e) => {
              setTitleDraft({ pageId, value: e.target.value });
              if (e.target.value.trim()) setSaveStatus('saving');
            }}
            onBlur={handleTitleBlur}
            aria-label="Título da página"
            className={`w-full bg-transparent text-3xl font-bold tracking-tight text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-[2.35rem] sm:leading-[1.15] ${
              fontStyle === 'serif' ? 'font-editorial' : 'font-heading'
            }`}
          />

          {/* Compact Metadata Strip */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <label htmlFor="page-learning-status">Estado:</label>
              <OptionSelect
                id="page-learning-status"
                value={page.learning_status}
                onChange={(e) =>
                  updatePageMeta(page.id, {
                    learning_status: e.target.value as LearningStatus,
                  })
                }
                className="h-7 px-2 text-xs font-medium"
              >
                <option value="not_started">Por iniciar</option>
                <option value="learning">A aprender</option>
                <option value="learned">Aprendido</option>
                <option value="review">Rever</option>
              </OptionSelect>
            </div>

            <button
              type="button"
              onClick={() =>
                updatePageMeta(page.id, { is_favorite: !page.is_favorite })
              }
              className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
            >
              <Star
                className={`h-3.5 w-3.5 ${
                  page.is_favorite ? 'fill-warning text-warning' : ''
                }`}
              />
              <span>{page.is_favorite ? 'Favorita' : 'Favoritar'}</span>
            </button>

            <span className="tabular-nums">
              Editado{' '}
              <FormattedDate date={page.updated_at} pattern="d 'de' MMM, HH:mm" />
            </span>
          </div>

          {/* Tags */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Tag className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            {page.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-md bg-surface-elevated px-2 py-0.5 text-xs text-muted-foreground"
              >
                <span>#{tag}</span>
                <button
                  type="button"
                  onClick={() =>
                    updatePageMeta(page.id, {
                      tags: page.tags.filter((t) => t !== tag),
                    })
                  }
                  aria-label={`Remover etiqueta ${tag}`}
                  className="hover:text-danger"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <form onSubmit={handleAddTag} className="inline-flex items-center">
              <input
                type="text"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                placeholder="+ etiqueta"
                aria-label="Adicionar etiqueta"
                className="w-24 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </form>
          </div>

          {/* Quiet Active Study Shortcuts (hidden in focus mode) */}
          {!focusMode && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border/70 pb-4 pt-1">
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={studyBusy !== null}
              onClick={() => void handleQuickGenerateStudy('flashcards')}
            >
              {studyBusy === 'flashcards' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-teal" />
              ) : (
                <Layers className="h-3.5 w-3.5 text-accent-teal" />
              )}
              <span>Gerar flashcards</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={studyBusy !== null}
              onClick={() => void handleQuickGenerateStudy('quiz')}
            >
              {studyBusy === 'quiz' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-teal" />
              ) : (
                <GraduationCap className="h-3.5 w-3.5 text-accent-teal" />
              )}
              <span>Gerar quiz</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => {
                const sub = createPage({
                  notebookId: page.notebook_id,
                  folderId: page.folder_id,
                  parentPageId: page.id,
                  title: `Subpágina de ${page.title}`,
                });
                router.push(`/pages/${sub.id}`);
              }}
            >
              <FilePlus className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Nova subpágina</span>
            </Button>
          </div>
          )}

          {studyDraftError && (
            <p className="text-xs font-medium text-danger" role="alert">
              {studyDraftError}
            </p>
          )}
        </div>

        {/* TipTap Rich Editor (Selection-Only Toolbar + Slash Menu + Margin Handles) */}
        <PageEditor
          key={`${page.id}-${restoreNonce}`}
          pageId={page.id}
          pageTitle={page.title}
          initialContent={page.content_json}
          version={page.version}
          fontStyle={fontStyle}
          onSave={(json, expectedVersion) =>
            savePageContent({
              pageId: page.id,
              content_json: json,
              expectedVersion,
            })
          }
          onSaveStatusChange={setSaveStatus}
          onOutlineChange={setOutlineHeadings}
          onStatsChange={setDocStats}
        />

        {/* Quiet Reading Footer Stats (inspired by Notion block/word footer) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4 text-[11px] tabular-nums text-muted-foreground">
          <span>
            {docStats.words} palavras · {docStats.characters} caracteres ·{' '}
            {docStats.readingMinutes > 0
              ? `~${docStats.readingMinutes} min de leitura`
              : 'Nota em branco'}
          </span>
          <span>
            Seleciona texto para formatar ou usa <kbd className="font-mono">/</kbd> para blocos
          </span>
        </div>

        {/* Subpages */}
        {subpages.length > 0 && (
          <section className="surface-card rounded-2xl p-5 space-y-2.5">
            <h2 className="text-xs font-medium text-muted-foreground">
              Subpáginas
            </h2>
            <ul className="space-y-1">
              {subpages.map((sp) => (
                <li key={sp.id}>
                  <Link
                    href={`/pages/${sp.id}`}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover"
                  >
                    {sp.icon ? (
                      <span className="text-sm">{sp.icon}</span>
                    ) : (
                      <FileText className="h-4 w-4 text-muted-foreground" />
                    )}
                    <span>{sp.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        </div>

        {/* Expandable Nearby Quick Notes Dock */}
        <PageNotesDock
          pageId={page.id}
          open={notesDockOpen}
          onOpenChange={setNotesDockOpen}
        />
      </div>

      {/* Floating Right-Margin Document Outline Minimap + Mobile Bottom Sheet */}
      {!notesDockOpen && !focusMode && (
        <DocumentOutlineMinimap
          headings={outlineHeadings}
          editorContainerRef={editorWrapRef}
          mobileOpen={mobileOutlineOpen}
          onMobileOpenChange={setMobileOutlineOpen}
        />
      )}
    </div>
  );
}
