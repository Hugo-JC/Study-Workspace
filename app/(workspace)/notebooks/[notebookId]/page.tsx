'use client';

import { use, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Lock,
  Palette,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  isNotebookLockedForSession,
  SetNotebookLockDialog,
  UnlockNotebookScreen,
} from '@/components/notebooks/NotebookLockDialogs';
import { AnimatedBackLink } from '@/components/shared/AnimatedBackLink';
import { FormattedDate } from '@/components/shared/FormattedDate';
import { NotebookIconBadge } from '@/components/shared/MascotLogo';
import { LearningStatusLabel } from '@/components/shared/StatusHelpers';
import { Button } from '@/components/ui/button';
import {
  COVER_PRESETS,
  getCoverGradient,
  NOTEBOOK_COLOR_SWATCHES,
  NOTEBOOK_LUCIDE_ICONS,
  PAGE_EMOJI_ICONS,
} from '@/lib/customization/presets';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { OptionSelect } from '@/components/ui/option-select';
import { ShareItemButton } from '@/components/projects/ShareItemButton';
import { markdownToTipTapJson } from '@/lib/documents/markdown-to-tiptap';
import { notebookToMarkdown } from '@/lib/projects/markdown';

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
  const unlockedNotebookIds = useUIStore((s) => s.unlockedNotebookIds);
  const lockNotebook = useUIStore((s) => s.lockNotebook);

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
  const [editingDesc, setEditingDesc] = useState(false);
  const [descDraft, setDescDraft] = useState('');
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [lockDialogOpen, setLockDialogOpen] = useState(false);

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

  if (isNotebookLockedForSession(notebook, unlockedNotebookIds)) {
    return <UnlockNotebookScreen notebook={notebook} />;
  }

  const coverGradient = getCoverGradient(notebook.cover);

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

  const handleCreateFromTemplate = (
    tpl: 'cornell' | 'feynman' | 'exam'
  ) => {
    const templates = {
      cornell: {
        title: 'Notas Cornell',
        icon: '🗒️',
        md: '# Notas Cornell\n\n## Tópicos e Perguntas-Chave\n\n- Qual é a ideia central deste tema?\n- Que conceitos precisam de revisão?\n\n## Apontamentos da Aula / Leitura\n\nEscreve aqui as ideias principais de forma estruturada.\n\n## Síntese Final (em 3 frases)\n\n> Resume o essencial com as tuas próprias palavras.',
      },
      feynman: {
        title: 'Técnica de Feynman',
        icon: '🧠',
        md: '# Técnica de Feynman\n\n## 1. Conceito escolhido\n\nNome do tema:\n\n## 2. Explicação simples (como para um iniciante)\n\nExplica sem jargão técnico.\n\n## 3. Lacunas detetadas\n\n- [ ] Ponto que ainda não domino totalmente\n\n## 4. Analogia e exemplo prático\n\n',
      },
      exam: {
        title: 'Plano de Revisão para Exame',
        icon: '🎯',
        md: '# Plano de Revisão\n\n## Matéria prioritária\n\n- [ ] Rever definições fundamentais\n- [ ] Resolver exercícios práticos\n- [ ] Testar recordação ativa sem consultar apontamentos\n\n## Dúvidas em aberto\n\n',
      },
    } as const;
    const chosen = templates[tpl];
    const pg = createPage({
      notebookId,
      folderId: selectedFolderId || null,
      title: chosen.title,
      icon: chosen.icon,
      initialJson: markdownToTipTapJson(chosen.md),
    });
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
            {pg.icon ? (
              <span className="shrink-0 text-sm leading-none">{pg.icon}</span>
            ) : (
              <FileText
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            )}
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
    <div className="pb-12">
      {/* Notion-style Notebook Cover Header */}
      <div
        className="relative -mx-4 -mt-5 mb-5 h-24 overflow-hidden sm:-mx-8 sm:-mt-7 sm:mb-6 sm:h-36 lg:-mx-12"
        style={{
          background:
            coverGradient ||
            `linear-gradient(135deg, ${notebook.color}22 0%, transparent 100%)`,
        }}
      >
        <div className="mx-auto max-w-5xl px-4 pt-3 sm:px-8 sm:pt-4 lg:px-12">
          <AnimatedBackLink href="/notebooks" label="Cadernos" variant="floating" />
        </div>
      </div>

      <div className="mx-auto max-w-5xl space-y-6 sm:space-y-7">
        {/* Header */}
        <div className="relative -mt-10 sm:-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <div className="flex items-end gap-3.5">
              <NotebookIconBadge
                icon={notebook.icon}
                color={notebook.color}
                size="lg"
              />
              {editingTitle ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (titleDraft.trim()) {
                      updateNotebook(notebook.id, { title: titleDraft.trim() });
                    }
                    setEditingTitle(false);
                  }}
                  className="flex items-center gap-2"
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
              )}
            </div>

            {editingDesc ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateNotebook(notebook.id, { description: descDraft.trim() });
                  setEditingDesc(false);
                }}
                className="flex max-w-xl items-center gap-2"
              >
                <input
                  type="text"
                  autoFocus
                  value={descDraft}
                  onChange={(e) => setDescDraft(e.target.value)}
                  placeholder="Descrição do caderno..."
                  className="h-8 flex-1 rounded-lg border border-border bg-surface px-2.5 text-sm text-foreground focus:outline-none"
                />
                <Button type="submit" size="xs">
                  Guardar
                </Button>
              </form>
            ) : (
              <p
                onClick={() => {
                  setDescDraft(notebook.description);
                  setEditingDesc(true);
                }}
                title="Clica para editar descrição"
                className="cursor-pointer text-sm text-muted-foreground hover:text-foreground"
              >
                {notebook.description || 'Clica para adicionar uma descrição ao caderno...'}
              </p>
            )}
          </div>

          <div className="relative flex flex-wrap items-center gap-2 self-start sm:self-end">
            <ShareItemButton
              kind="notebook"
              title={notebook.title}
              icon={notebook.icon && notebook.icon.length <= 4 ? notebook.icon : '📘'}
              description={notebook.description}
              getContent={() => notebookToMarkdown(notebook, useWorkspaceStore.getState().data.pages)}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLockDialogOpen(true)}
              aria-label={notebook.lock_enabled ? 'Gerir código PIN do caderno' : 'Trancar caderno com PIN'}
            >
              <Lock className="h-3.5 w-3.5 text-accent-teal" aria-hidden="true" />
              <span>{notebook.lock_enabled ? 'PIN ativo' : 'Trancar'}</span>
            </Button>

            {notebook.lock_enabled && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => lockNotebook(notebook.id)}
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bloquear já</span>
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCustomizeOpen((v) => !v)}
            >
              <Palette className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Personalizar</span>
            </Button>

            <SetNotebookLockDialog
              notebook={notebook}
              open={lockDialogOpen}
              onOpenChange={setLockDialogOpen}
            />

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setActiveContext({ mode: 'notebook', notebookId: notebook.id });
                setAiDrawerOpen(true);
              }}
            >
              <Sparkles className="h-3.5 w-3.5 text-accent-teal" aria-hidden="true" />
              <span>IA do caderno</span>
            </Button>

            {customizeOpen && (
              <div className="surface-float fixed inset-x-3 top-16 z-30 rounded-2xl p-4 space-y-3 text-xs sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-72 sm:p-3.5">
                <div className="flex items-center justify-between sm:hidden">
                  <span className="font-semibold text-foreground">
                    Personalizar caderno
                  </span>
                  <button
                    type="button"
                    onClick={() => setCustomizeOpen(false)}
                    className="rounded-lg px-2 py-1 text-muted-foreground"
                  >
                    Fechar
                  </button>
                </div>
                <div className="space-y-1.5">
                  <p className="font-medium text-muted-foreground">Cor</p>
                  <div className="flex flex-wrap gap-2">
                    {NOTEBOOK_COLOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.value}
                        type="button"
                        onClick={() => updateNotebook(notebook.id, { color: sw.value })}
                        aria-label={sw.label}
                        className={`h-6 w-6 rounded-full transition-transform duration-150 ${
                          notebook.color === sw.value
                            ? 'scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-surface'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: sw.value }}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="font-medium text-muted-foreground">Ícone</p>
                  <div className="grid grid-cols-6 gap-1.5">
                    {NOTEBOOK_LUCIDE_ICONS.slice(0, 6).map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => updateNotebook(notebook.id, { icon: ic })}
                        className={`flex h-8 items-center justify-center rounded-lg transition-all duration-150 ${
                          notebook.icon === ic
                            ? 'bg-accent ring-2 ring-accent-teal'
                            : 'bg-surface-elevated/60 hover:bg-surface-hover'
                        }`}
                      >
                        <NotebookIconBadge
                          icon={ic}
                          color={notebook.color}
                          size="xs"
                        />
                      </button>
                    ))}
                    {PAGE_EMOJI_ICONS.slice(0, 6).map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => updateNotebook(notebook.id, { icon: emoji })}
                        className={`flex h-8 items-center justify-center rounded-lg text-sm transition-all duration-150 ${
                          notebook.icon === emoji
                            ? 'bg-accent ring-2 ring-accent-teal'
                            : 'bg-surface-elevated/60 hover:bg-surface-hover'
                        }`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-muted-foreground">Capa</p>
                    {notebook.cover && (
                      <button
                        type="button"
                        onClick={() => updateNotebook(notebook.id, { cover: null })}
                        className="text-[11px] text-muted-foreground hover:text-foreground"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {COVER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          updateNotebook(notebook.id, { cover: preset.id })
                        }
                        className={`h-7 rounded-lg transition-all duration-150 ${
                          notebook.cover === preset.id
                            ? 'ring-2 ring-accent-teal'
                            : 'hover:opacity-90'
                        }`}
                        style={{ background: preset.gradient }}
                        title={preset.label}
                        aria-label={preset.label}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Quick Create Bar */}
        <div className="grid gap-3.5 sm:gap-4 md:grid-cols-2">
          <form
            onSubmit={handleCreatePage}
            className="surface-card flex flex-col gap-2 rounded-2xl p-2.5 sm:flex-row sm:items-center sm:p-2"
          >
            <input
              type="text"
              value={newPageTitle}
              onChange={(e) => setNewPageTitle(e.target.value)}
              placeholder="Título da nova página..."
              aria-label="Título da nova página"
              className="min-h-[40px] min-w-0 flex-1 bg-transparent px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <div className="flex items-center gap-2">
              {folders.length > 0 && (
                <OptionSelect
                  value={selectedFolderId}
                  onChange={(e) => setSelectedFolderId(e.target.value)}
                  aria-label="Pasta de destino"
                  className="h-10 sm:h-8 flex-1 sm:flex-initial text-xs"
                >
                  <option value="">Sem pasta</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </OptionSelect>
              )}
              <Button
                type="submit"
                size="sm"
                disabled={!newPageTitle.trim()}
                className="h-10 sm:h-9 shrink-0"
              >
                <FilePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nova página</span>
              </Button>
            </div>
          </form>

          <form
            onSubmit={handleCreateFolder}
            className="surface-card flex flex-col gap-2 rounded-2xl p-2.5 sm:flex-row sm:items-center sm:p-2"
          >
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Nome da nova pasta..."
              aria-label="Nome da nova pasta"
              className="min-h-[40px] min-w-0 flex-1 bg-transparent px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={!newFolderName.trim()}
              className="h-10 sm:h-9 shrink-0"
            >
              <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Nova pasta</span>
            </Button>
          </form>
        </div>

        {/* One-click Student Page Templates */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-accent-teal" aria-hidden="true" />
            Modelos rápidos:
          </span>
          <button
            type="button"
            onClick={() => handleCreateFromTemplate('cornell')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-surface px-2.5 py-1.5 font-medium text-foreground shadow-xs transition-colors hover:bg-surface-hover"
          >
            <span aria-hidden="true">🗒️</span>
            <span>Notas Cornell</span>
          </button>
          <button
            type="button"
            onClick={() => handleCreateFromTemplate('feynman')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-surface px-2.5 py-1.5 font-medium text-foreground shadow-xs transition-colors hover:bg-surface-hover"
          >
            <span aria-hidden="true">🧠</span>
            <span>Técnica de Feynman</span>
          </button>
          <button
            type="button"
            onClick={() => handleCreateFromTemplate('exam')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-surface px-2.5 py-1.5 font-medium text-foreground shadow-xs transition-colors hover:bg-surface-hover"
          >
            <span aria-hidden="true">🎯</span>
            <span>Plano de Exame</span>
          </button>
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
                  className="surface-card rounded-2xl p-5 space-y-3"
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

            <div className="surface-card rounded-2xl p-5 space-y-3">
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
            className="surface-card h-fit rounded-2xl p-5 space-y-4"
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
              <div className="border-t border-border/50 pt-4 space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Associar fonte da Biblioteca
                </p>
                <OptionSelect
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      toggleSourceNotebook(e.target.value, notebookId);
                      e.target.value = '';
                    }
                  }}
                  aria-label="Associar fonte ao caderno"
                  className="h-9 w-full text-xs"
                >
                  <option value="" disabled>
                    Selecionar fonte...
                  </option>
                  {unlinkedSources.map((src) => (
                    <option key={src.id} value={src.id}>
                      {src.title}
                    </option>
                  ))}
                </OptionSelect>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
