'use client';

import { use, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, FileText, Sparkles, Trash2 } from 'lucide-react';
import { FormattedDate } from '@/components/shared/FormattedDate';
import { SourceStatusLabel } from '@/components/shared/StatusHelpers';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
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
  const deleteSource = useWorkspaceStore((s) => s.deleteSource);
  const setActiveContext = useUIStore((s) => s.setActiveContext);
  const setAiDrawerOpen = useUIStore((s) => s.setAiDrawerOpen);

  const source = data.sources.find((s) => s.id === sourceId);
  const sourceChunks = useMemo(
    () =>
      data.chunks.filter(
        (c) => c.origin_type === 'source' && c.origin_id === sourceId
      ),
    [data.chunks, sourceId]
  );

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

  return (
    <div className="mx-auto max-w-4xl space-y-7 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/library"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Voltar à Biblioteca</span>
        </Link>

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

      {/* Metadata card */}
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
                  {sourceChunks.length} excerto(s) indexado(s)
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
            {data.notebooks.map((nb) => {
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
            })}
          </div>
        </div>
      </section>

      {/* Extracted text preview */}
      <section className="surface-card rounded-2xl p-7 space-y-3">
        <h2 className="font-heading text-sm font-semibold text-foreground">
          Texto extraído
        </h2>
        {source.extracted_text ? (
          <pre className="max-h-[480px] overflow-y-auto whitespace-pre-wrap rounded-xl bg-surface-elevated/60 p-5 font-sans text-sm leading-relaxed text-foreground">
            {source.extracted_text}
          </pre>
        ) : (
          <p className="text-xs text-muted-foreground">
            Sem texto extraído disponível para esta fonte.
          </p>
        )}
      </section>
    </div>
  );
}
