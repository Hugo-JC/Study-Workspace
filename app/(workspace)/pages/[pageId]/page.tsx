'use client';

import { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormattedDate } from '@/components/shared/FormattedDate';
import {
  Check,
  Download,
  FilePlus,
  FileText,
  GraduationCap,
  Layers,
  Loader2,
  Sparkles,
  Star,
  Tag,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageEditor } from '@/features/editor/PageEditor';
import { tiptapJsonToMarkdown } from '@/lib/documents/chunking';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { LearningStatus } from '@/types/workspace';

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
  const updatePageMeta = useWorkspaceStore((s) => s.updatePageMeta);
  const createPage = useWorkspaceStore((s) => s.createPage);
  const createDeck = useWorkspaceStore((s) => s.createDeck);
  const addFlashcard = useWorkspaceStore((s) => s.addFlashcard);
  const createQuiz = useWorkspaceStore((s) => s.createQuiz);

  const setActiveContext = useUIStore((s) => s.setActiveContext);
  const setAiDrawerOpen = useUIStore((s) => s.setAiDrawerOpen);

  const page = data.pages.find((p) => p.id === pageId);
  const notebook = page
    ? data.notebooks.find((n) => n.id === page.notebook_id)
    : null;
  const subpages = useMemo(
    () => data.pages.filter((p) => p.parent_page_id === pageId),
    [data.pages, pageId]
  );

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
    <div className="mx-auto max-w-[780px] space-y-7 pb-20">
      {/* Top Action & Save Status Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {notebook && (
            <Link
              href={`/notebooks/${notebook.id}`}
              className="transition-colors hover:text-foreground"
            >
              {notebook.title}
            </Link>
          )}
          <span aria-hidden="true">/</span>
          <span className="truncate font-medium text-foreground">{page.title}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            aria-live="polite"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
          >
            {saveStatus === 'saving' && (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-teal" />
                <span>A guardar…</span>
              </>
            )}
            {saveStatus === 'saved' && (
              <>
                <Check className="h-3.5 w-3.5 text-success" />
                <span>Guardado</span>
              </>
            )}
            {saveStatus === 'error' && (
              <span className="text-danger">Falha ao guardar</span>
            )}
          </span>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportMarkdown}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exportar .md</span>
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
            <span>IA desta página</span>
          </Button>
        </div>
      </div>

      {/* Document Title & Calm Metadata */}
      <div className="space-y-4">
        <input
          type="text"
          value={titleInput}
          onChange={(e) => {
            setTitleDraft({ pageId, value: e.target.value });
            if (e.target.value.trim()) setSaveStatus('saving');
          }}
          onBlur={handleTitleBlur}
          aria-label="Título da página"
          className="w-full bg-transparent font-heading text-3xl font-bold tracking-tight text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-4xl"
        />

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <label htmlFor="page-learning-status">Estado:</label>
            <select
              id="page-learning-status"
              value={page.learning_status}
              onChange={(e) =>
                updatePageMeta(page.id, {
                  learning_status: e.target.value as LearningStatus,
                })
              }
              className="h-8 rounded-xl bg-surface-elevated px-2.5 text-xs font-medium text-foreground focus:outline-none"
            >
              <option value="not_started">Por iniciar</option>
              <option value="learning">A aprender</option>
              <option value="learned">Aprendido</option>
              <option value="review">Rever</option>
            </select>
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
            <span>{page.is_favorite ? 'Favorita' : 'Marcar favorita'}</span>
          </button>

          <span className="tabular-nums">
            Atualizado{' '}
            <FormattedDate date={page.updated_at} pattern="d 'de' MMM, HH:mm" />
          </span>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <Tag className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
          {page.tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground"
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

        {/* Active Study Generation Shortcuts */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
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
            size="sm"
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
            variant="outline"
            size="sm"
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

        {studyDraftError && (
          <p className="text-xs font-medium text-danger" role="alert">
            {studyDraftError}
          </p>
        )}
      </div>

      {/* TipTap Rich Editor */}
      <PageEditor
        pageId={page.id}
        pageTitle={page.title}
        initialContent={page.content_json}
        version={page.version}
        onSave={(json, expectedVersion) =>
          savePageContent({
            pageId: page.id,
            content_json: json,
            expectedVersion,
          })
        }
        onSaveStatusChange={setSaveStatus}
      />

      {/* Subpages */}
      {subpages.length > 0 && (
        <section className="surface-card rounded-2xl p-6 space-y-3">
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
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span>{sp.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
