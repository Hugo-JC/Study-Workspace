'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  FileText,
  FolderOpen,
  GraduationCap,
  Search,
  Sparkles,
  StickyNote,
} from 'lucide-react';
import { isNotebookLockedForSession } from '@/components/notebooks/NotebookLockDialogs';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

interface SearchResultItem {
  id: string;
  kind: 'notebook' | 'note' | 'page' | 'source' | 'action';
  title: string;
  subtitle: string;
  href: string;
}

export function CommandPalette() {
  const router = useRouter();
  const open = useUIStore((s) => s.commandPaletteOpen);
  const setOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const unlockedNotebookIds = useUIStore((s) => s.unlockedNotebookIds);
  const data = useWorkspaceStore((s) => s.data);

  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const items: SearchResultItem[] = [];

    data.notebooks
      .filter((n) => !n.archived_at)
      .forEach((n) => {
        if (
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.description.toLowerCase().includes(q)
        ) {
          items.push({
            id: n.id,
            kind: 'notebook',
            title: n.title,
            subtitle: isNotebookLockedForSession(n, unlockedNotebookIds) ? 'Caderno trancado' : 'Caderno',
            href: `/notebooks/${n.id}`,
          });
        }
      });

    (data.quickNotes ?? []).forEach((note) => {
      if (
        !q ||
        note.title.toLowerCase().includes(q) ||
        note.content_text.toLowerCase().includes(q)
      ) {
        items.push({
          id: note.id,
          kind: 'note',
          title: note.title,
          subtitle: 'Nota rápida',
          href: `/notes?id=${note.id}`,
        });
      }
    });

    data.pages.forEach((p) => {
      const nb = data.notebooks.find((n) => n.id === p.notebook_id);
      if (isNotebookLockedForSession(nb, unlockedNotebookIds)) return;
      const matchesTag = p.tags.some((t) => t.toLowerCase().includes(q));
      if (
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.content_text.toLowerCase().includes(q) ||
        matchesTag
      ) {
        items.push({
          id: p.id,
          kind: 'page',
          title: p.title,
          subtitle: nb ? `Página · ${nb.title}` : 'Página',
          href: `/pages/${p.id}`,
        });
      }
    });

    data.sources.forEach((s) => {
      if (
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.extracted_text.toLowerCase().includes(q)
      ) {
        items.push({
          id: s.id,
          kind: 'source',
          title: s.title,
          subtitle: `Fonte · ${s.source_type.toUpperCase()}`,
          href: `/library/${s.id}`,
        });
      }
    });

    if (!q) {
      items.push(
        {
          id: 'act-study',
          kind: 'action',
          title: 'Abrir Sala de Estudo',
          subtitle: 'Flashcards FSRS e Quizzes',
          href: '/study',
        },
        {
          id: 'act-ai',
          kind: 'action',
          title: 'Abrir Assistente IA',
          subtitle: 'Conversa geral ou contextual',
          href: '/assistant',
        }
      );
    }

    return items.slice(0, 12);
  }, [data, query, unlockedNotebookIds]);

  const navigate = (href: string) => {
    setOpen(false);
    setQuery('');
    router.push(href);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showCloseButton={false}
        className="top-[8%] translate-y-0 gap-0 overflow-hidden p-0 sm:top-[18%] sm:max-w-xl"
      >
        <DialogTitle className="sr-only">
          Pesquisa global do workspace
        </DialogTitle>

        <div className="flex items-center gap-3 border-b border-border/80 px-4 py-3.5 sm:px-5 sm:py-4">
          <Search
            className="h-4 w-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar cadernos, páginas, etiquetas ou fontes..."
            aria-label="Pesquisar no workspace"
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </div>

        <div className="max-h-[52dvh] sm:max-h-80 overflow-y-auto p-2.5">
          {results.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              Nenhum resultado encontrado para &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {results.map((item) => (
                <li key={`${item.kind}-${item.id}`}>
                  <button
                    type="button"
                    onClick={() => navigate(item.href)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {item.kind === 'notebook' && (
                        <BookOpen
                          className="h-4 w-4 shrink-0 text-accent-teal"
                          aria-hidden="true"
                        />
                      )}
                      {item.kind === 'note' && (
                        <StickyNote
                          className="h-4 w-4 shrink-0 text-accent-teal"
                          aria-hidden="true"
                        />
                      )}
                      {item.kind === 'page' && (
                        <FileText
                          className="h-4 w-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                      {item.kind === 'source' && (
                        <FolderOpen
                          className="h-4 w-4 shrink-0 text-warning"
                          aria-hidden="true"
                        />
                      )}
                      {item.kind === 'action' &&
                        (item.id === 'act-ai' ? (
                          <Sparkles
                            className="h-4 w-4 shrink-0 text-accent-teal"
                            aria-hidden="true"
                          />
                        ) : (
                          <GraduationCap
                            className="h-4 w-4 shrink-0 text-success"
                            aria-hidden="true"
                          />
                        ))}
                      <span className="truncate font-medium text-foreground">
                        {item.title}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {item.subtitle}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border/80 bg-surface-elevated/60 px-4 py-2.5 text-xs text-muted-foreground sm:px-5">
          <span>Navegação rápida pelo workspace</span>
          <span className="hidden font-mono text-[11px] sm:inline">ESC para fechar</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
