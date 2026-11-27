'use client';

import { use, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FormattedDate } from '@/components/shared/FormattedDate';
import { LearningStatusLabel } from '@/components/shared/StatusHelpers';
import { Button } from '@/components/ui/button';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

export default function NotebookDetailPage({
  params,
}: {
  params: Promise<{ notebookId: string }>;
}) {
  const { notebookId } = use(params);
  const router = useRouter();
  const data = useWorkspaceStore((s) => s.data);
  const createFolder = useWorkspaceStore((s) => s.createFolder);
  const deleteFolder = useWorkspaceStore((s) => s.deleteFolder);
  const createPage = useWorkspaceStore((s) => s.createPage);
  const deletePage = useWorkspaceStore((s) => s.deletePage);
  const toggleSourceNotebook = useWorkspaceStore((s) => s.toggleSourceNotebook);
  const updateNotebook = useWorkspaceStore((s) => s.updateNotebook);

  const setActiveContext = useUIStore((s) => s.setActiveContext);
  const setAiDrawerOpen = useUIStore((s) => s.setAiDrawerOpen);

  const notebook = data.notebooks.find((n) => n.id === notebookId);
  const folders = useMemo(
    () => data.folders.filter((f) => f.notebook_id === notebookId),
    [data.folders, notebookId]
  );
  const pages = useMemo(
    () =>
      data.pages
        .filter((p) => p.notebook_id === notebookId)
        .sort((a, b) => a.sort_order - b.sort_order),
    [data.pages, notebookId]
  );
  const linkedSources = useMemo(
    () => data.sources.filter((s) => s.notebook_ids.includes(notebookId)),
    [data.sources, notebookId]
  );
  const unlinkedSources = useMemo(
    () => data.sources.filter((s) => !s.notebook_ids.includes(notebookId)),
    [data.sources, notebookId]
  );

  const [newFolderName, setNewFolderName] = useState('');
  const [newPageTitle, setNewPageTitle] = useState('');
  const [selectedFolderId, setSelectedFolderId] = useState<string>('');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  if (!notebook) {
    return (
      <div className="surface-card mx-auto max-w-2xl rounded-2xl p-10 text-center space-y-4">
        <p className="text-sm font-medium text-foreground">
          Caderno não encontrado.
        </p>
        <Link
          href="/notebooks"
          className="inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground"
        >
          Voltar aos cadernos
        </Link>
      </div>
    );
  }

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    createFolder({ notebookId, name: newFolderName });
    setNewFolderName('');
  };

  const handleCreatePage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPageTitle.trim()) return;
    const pg = createPage({
      notebookId,
      folderId: selectedFolderId || null,
      title: newPageTitle,
    });
    setNewPageTitle('');
    router.push(`/pages/${pg.id}`);
  };

  const rootPages = pages.filter((p) => !p.folder_id && !p.parent_page_id);

  const renderPageRow = (pg: (typeof pages)[number], depth = 0) => {
    const subpages = pages.filter((child) => child.parent_page_id === pg.id);
    return (
      <div
        key={pg.id}
        className={depth > 0 ? 'ml-6 border-l border-border/70 pl-3' : ''}
      >
        <div className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-surface-elevated">
          <Link
            href={`/pages/${pg.id}`}
            className="flex min-w-0 flex-1 items-center gap-3"
          >
            <FileText
              className="h-4 w-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span className="truncate text-sm font-medium text-foreground">
              {pg.title}
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-3">
            <LearningStatusLabel status={pg.learning_status} />
            <span className="hidden text-xs tabular-nums text-muted-foreground sm:inline">
              <FormattedDate date={pg.updated_at} pattern="d MMM" />
            </span>
            <button
              type="button"
              onClick={() => deletePage(pg.id)}
              aria-label={`Eliminar página ${pg.title}`}
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        {subpages.map((sp) => renderPageRow(sp, depth + 1))}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          {editingTitle ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (titleDraft.trim()) {
                  updateNotebook(notebook.id, { title: titleDraft.trim() });
                }
                setEditingTitle(false);
              }}
              className="flex items-center gap-2.5"
            >
              <input
                type="text"
                autoFocus
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                className="h-10 rounded-xl border border-accent-teal/60 bg-surface px-3.5 font-heading text-xl font-bold text-foreground focus:outline-none"
              />
              <Button type="submit" size="sm">
                Guardar
              </Button>
            </form>
          ) : (
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-elevated">
                <BookOpen
                  className="h-5 w-5"
                  style={{ color: notebook.color }}
                  aria-hidden="true"
                />
              </span>
              <h1
                onClick={() => {
                  setTitleDraft(notebook.title);
                  setEditingTitle(true);
                }}
                title="Clica para renomear"
                className="cursor-pointer font-heading text-2xl font-bold tracking-tight text-foreground transition-colors hover:text-accent-teal sm:text-3xl"
              >
                {notebook.title}
              </h1>
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            {notebook.description || 'Caderno de estudo pessoal'}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setActiveContext({ mode: 'notebook', notebookId: notebook.id });
            setAiDrawerOpen(true);
          }}
          className="self-start"
        >
          <Sparkles className="h-4 w-4 text-accent-teal" aria-hidden="true" />
          <span>Perguntar à IA sobre este caderno</span>
        </Button>
      </div>

      {/* Quick Create Bar */}
      <div className="grid gap-4 md:grid-cols-2">
        <form
          onSubmit={handleCreatePage}
          className="surface-card flex items-center gap-2 rounded-2xl p-2.5"
        >
          <input
            type="text"
            value={newPageTitle}
            onChange={(e) => setNewPageTitle(e.target.value)}
            placeholder="Título da nova página..."
            aria-label="Título da nova página"
            className="min-w-0 flex-1 bg-transparent px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          {folders.length > 0 && (
            <select
              value={selectedFolderId}
              onChange={(e) => setSelectedFolderId(e.target.value)}
              aria-label="Pasta de destino"
              className="h-9 rounded-xl bg-surface-elevated px-2.5 text-xs text-foreground focus:outline-none"
            >
              <option value="">Sem pasta</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          )}
          <Button type="submit" size="sm" disabled={!newPageTitle.trim()}>
            <FilePlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nova página</span>
          </Button>
        </form>

        <form
          onSubmit={handleCreateFolder}
          className="surface-card flex items-center gap-2 rounded-2xl p-2.5"
        >
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="Nome da nova pasta..."
            aria-label="Nome da nova pasta"
            className="min-w-0 flex-1 bg-transparent px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={!newFolderName.trim()}
          >
            <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nova pasta</span>
          </Button>
        </form>
      </div>

      {/* Folders & Pages + Linked Sources */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section
          aria-label="Estrutura de pastas e páginas"
          className="space-y-5 lg:col-span-2"
        >
          {folders.map((folder) => {
            const folderPages = pages.filter(
              (p) => p.folder_id === folder.id && !p.parent_page_id
            );
            return (
              <div
                key={folder.id}
                className="surface-card rounded-2xl p-6 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5 font-heading text-sm font-semibold text-foreground">
                    <Folder
                      className="h-4 w-4 text-accent-teal"
                      aria-hidden="true"
                    />
                    <span>{folder.name}</span>
                    <span className="text-xs font-normal tabular-nums text-muted-foreground">
                      · {folderPages.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteFolder(folder.id)}
                    aria-label={`Eliminar pasta ${folder.name}`}
                    className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {folderPages.length === 0 ? (
                  <p className="px-2 py-2 text-xs text-muted-foreground">
                    Pasta vazia. Cria uma página acima e escolhe esta pasta.
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    {folderPages.map((pg) => renderPageRow(pg))}
                  </div>
                )}
              </div>
            );
          })}

          <div className="surface-card rounded-2xl p-6 space-y-3">
            <h2 className="text-xs font-medium text-muted-foreground">
              Páginas na raiz do caderno
            </h2>
            {rootPages.length === 0 ? (
              <p className="py-3 text-xs text-muted-foreground">
                Nenhuma página solta neste caderno.
              </p>
            ) : (
              <div className="space-y-0.5">
                {rootPages.map((pg) => renderPageRow(pg))}
              </div>
            )}
          </div>
        </section>

        {/* Linked Sources */}
        <section
          aria-label="Fontes associadas"
          className="surface-card h-fit rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-sm font-semibold text-foreground">
              Fontes associadas
            </h2>
            <Link
              href="/library"
              className="text-xs font-medium text-accent-teal hover:underline"
            >
              Biblioteca
            </Link>
          </div>

          {linkedSources.length === 0 ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Nenhuma fonte ligada a este caderno ainda.
            </p>
          ) : (
            <ul className="space-y-2">
              {linkedSources.map((src) => (
                <li
                  key={src.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-surface-elevated/70 px-3.5 py-2.5 text-xs transition-colors hover:bg-surface-hover"
                >
                  <Link
                    href={`/library/${src.id}`}
                    className="flex min-w-0 items-center gap-2.5 font-medium text-foreground hover:text-accent-teal"
                  >
                    <FolderOpen className="h-4 w-4 shrink-0 text-warning" />
                    <span className="truncate">{src.title}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleSourceNotebook(src.id, notebookId)}
                    className="text-[11px] text-muted-foreground hover:text-danger"
                  >
                    Remover
                  </button>
                </li>
              ))}
            </ul>
          )}

          {unlinkedSources.length > 0 && (
            <div className="border-t border-border/70 pt-4 space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Associar fonte da Biblioteca
              </p>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    toggleSourceNotebook(e.target.value, notebookId);
                    e.target.value = '';
                  }
                }}
                aria-label="Associar fonte ao caderno"
                className="h-10 w-full rounded-xl border border-input bg-surface-elevated/60 px-3 text-xs text-foreground focus:outline-none"
              >
                <option value="" disabled>
                  Selecionar fonte...
                </option>
                {unlinkedSources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.title}
                  </option>
                ))}
              </select>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
