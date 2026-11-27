'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Archive,
  BookOpen,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { FormattedDate } from '@/components/shared/FormattedDate';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useWorkspaceStore } from '@/stores/workspace-store';

export default function NotebooksPage() {
  const router = useRouter();
  const data = useWorkspaceStore((s) => s.data);
  const createNotebook = useWorkspaceStore((s) => s.createNotebook);
  const updateNotebook = useWorkspaceStore((s) => s.updateNotebook);
  const deleteNotebook = useWorkspaceStore((s) => s.deleteNotebook);

  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#14B8A6');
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

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('O nome do caderno é obrigatório.');
      return;
    }
    const created = createNotebook({ title, description, color });
    setTitle('');
    setDescription('');
    setError('');
    setCreateOpen(false);
    router.push(`/notebooks/${created.id}`);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Cadernos
          </h1>
          <p className="text-sm text-muted-foreground">
            O centro dos teus apontamentos, pastas e fontes associadas.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setCreateOpen(!createOpen)}
          className="self-start"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Novo caderno</span>
        </Button>
      </div>

      {createOpen && (
        <form
          onSubmit={handleCreate}
          className="surface-card rounded-2xl p-6 space-y-5"
        >
          <h2 className="font-heading text-base font-semibold text-foreground">
            Criar novo caderno
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="nb-title"
                className="block text-xs font-medium text-muted-foreground"
              >
                Nome do caderno
              </label>
              <Input
                id="nb-title"
                type="text"
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Matemática Discreta"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="nb-color"
                className="block text-xs font-medium text-muted-foreground"
              >
                Cor identificadora
              </label>
              <select
                id="nb-color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-surface-elevated/60 px-3.5 text-sm text-foreground focus:outline-none"
              >
                <option value="#14B8A6">Turquesa</option>
                <option value="#3B82F6">Azul</option>
                <option value="#22C55E">Verde</option>
                <option value="#F59E0B">Âmbar</option>
                <option value="#EC4899">Rosa</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="nb-desc"
              className="block text-xs font-medium text-muted-foreground"
            >
              Descrição
            </label>
            <Input
              id="nb-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Objetivos ou tópicos principais deste caderno..."
            />
          </div>
          {error && (
            <p className="text-xs font-medium text-danger" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit">Criar caderno</Button>
          </div>
        </form>
      )}

      {/* Filter bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-xs flex-1">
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

        <Tabs
          value={showArchived ? 'archived' : 'active'}
          onValueChange={(v) => setShowArchived(v === 'archived')}
        >
          <TabsList>
            <TabsTrigger value="active">Ativos</TabsTrigger>
            <TabsTrigger value="archived">Arquivados</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center space-y-4">
          <p className="text-sm font-medium text-foreground">
            {showArchived
              ? 'Nenhum caderno arquivado.'
              : 'Nenhum caderno encontrado.'}
          </p>
          {!showArchived && (
            <Button type="button" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>Criar caderno</span>
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
                className="surface-card group flex flex-col justify-between rounded-2xl p-6 transition-all duration-150 hover:bg-surface-elevated/70"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/notebooks/${nb.id}`}
                      className="flex min-w-0 items-center gap-3 font-heading text-base font-semibold text-foreground transition-colors group-hover:text-accent-teal"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-elevated">
                        <BookOpen
                          className="h-4 w-4"
                          style={{ color: nb.color }}
                          aria-hidden="true"
                        />
                      </span>
                      <span className="truncate">{nb.title}</span>
                    </Link>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateNotebook(nb.id, { is_favorite: !nb.is_favorite })
                        }
                        aria-label={`Favorito: ${nb.title}`}
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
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
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNotebook(nb.id)}
                        aria-label={`Eliminar ${nb.title}`}
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {nb.description && (
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {nb.description}
                    </p>
                  )}
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-border/70 pt-3.5 text-xs text-muted-foreground">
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
      )}
    </div>
  );
}
