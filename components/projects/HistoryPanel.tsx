'use client';

import { useMemo, useState } from 'react';
import useSWR from 'swr';
import { Columns2, Copy, History, Loader2, RotateCcw, Rows3 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { OptionSelect } from '@/components/ui/option-select';
import { DiffStat, DiffView } from '@/components/projects/DiffView';
import { MarkdownPreview } from '@/components/projects/MarkdownPreview';
import { UserAvatar } from '@/components/projects/UserAvatar';
import { diffLines, diffStats } from '@/lib/projects/diff';
import { fetchJson, sharedDetailKey, type SharedProject, type SharedVersion } from '@/lib/projects/client';
import { fullDate, timeAgo } from '@/lib/projects/time';
import { cn } from '@/lib/utils';

type Compare = 'previous' | 'current';
type Mode = 'diff' | 'content';

export function HistoryPanel({ project, canEdit, onRestore }: { project: SharedProject; canEdit: boolean; onRestore: (content: string, message: string) => Promise<boolean> }) {
  const { data, error, isLoading } = useSWR(sharedDetailKey(project.id, 'history') + `&v=${project.version}`, (url: string) => fetchJson<{ versions: SharedVersion[] }>(url), { keepPreviousData: true });
  const versions = useMemo(() => data?.versions ?? [], [data]);
  const [selected, setSelected] = useState<number | null>(null);
  const [compare, setCompare] = useState<Compare>('previous');
  const [mode, setMode] = useState<Mode>('diff');
  const [layout, setLayout] = useState<'unified' | 'split'>('unified');
  const [confirm, setConfirm] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const stats = useMemo(() => {
    const map = new Map<number, { added: number; removed: number }>();
    versions.forEach((v, i) => {
      const prev = versions[i + 1];
      map.set(v.version, diffStats(diffLines(prev?.content ?? '', v.content)));
    });
    return map;
  }, [versions]);

  const active = versions.find((v) => v.version === selected) ?? versions[0];
  const activeIndex = active ? versions.indexOf(active) : -1;
  const previous = activeIndex >= 0 ? versions[activeIndex + 1] : undefined;
  const isLatest = active?.version === project.version;
  const before = compare === 'previous' ? previous?.content ?? '' : active?.content ?? '';
  const after = compare === 'previous' ? active?.content ?? '' : project.content;

  async function restore() {
    if (!active) return;
    setRestoring(true);
    const ok = await onRestore(active.content, `Restaurado da versão ${active.version}`);
    setRestoring(false);
    setConfirm(false);
    if (ok) setSelected(null);
  }

  if (error) return <p className="p-6 text-sm text-muted-foreground">{error.message}</p>;
  if (isLoading && !data) return <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> A carregar histórico...</div>;
  if (!active) return <p className="p-6 text-sm text-muted-foreground">Ainda não há versões guardadas.</p>;

  return (
    <div className="grid min-h-[520px] gap-0 lg:grid-cols-[300px_1fr]">
      <aside className="border-b border-border lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-2 px-4 py-3 text-xs font-medium text-muted-foreground"><History className="size-3.5" /> {versions.length} {versions.length === 1 ? 'versão' : 'versões'}</div>
        <ol className="flex max-h-[260px] flex-col overflow-y-auto px-2 pb-2 lg:max-h-[640px]" aria-label="Versões">
          {versions.map((version, index) => {
            const stat = stats.get(version.version);
            const isActive = version.version === active.version;
            return (
              <li key={version.version} className="relative">
                {index < versions.length - 1 && <span className="absolute left-[23px] top-9 bottom-[-6px] w-px bg-border" aria-hidden="true" />}
                <button
                  type="button"
                  onClick={() => setSelected(version.version)}
                  aria-current={isActive}
                  className={cn('relative flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-left transition-colors', isActive ? 'bg-surface-hover' : 'hover:bg-surface-hover/50')}
                >
                  <UserAvatar name={version.author_name} seed={version.author_id} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[13px] font-medium text-foreground">{version.message || (index === versions.length - 1 ? 'Versão inicial' : 'Alterações guardadas')}</span>
                      {version.version === project.version && <span className="shrink-0 rounded-md bg-accent px-1.5 py-0.5 text-[10px] font-medium text-accent-foreground">Atual</span>}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span className="truncate">{version.author_name}</span>·<span className="shrink-0" title={fullDate(version.created_at)}>{timeAgo(version.created_at)}</span>
                    </span>
                    <span className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="font-mono">v{version.version}</span>
                      {stat && <DiffStat added={stat.added} removed={stat.removed} />}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </aside>

      <section className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">Versão {active.version}</p>
            <p className="text-[11px] text-muted-foreground">{active.author_name} · {fullDate(active.created_at)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex h-8 items-center rounded-lg bg-surface-elevated/75 p-0.5 text-xs" role="group" aria-label="Mostrar">
              {(['diff', 'content'] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m} className={cn('h-full rounded-md px-2.5 font-medium transition-[background-color,color] duration-150', mode === m ? 'bg-surface text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground')}>{m === 'diff' ? 'Diferenças' : 'Conteúdo'}</button>
              ))}
            </div>
            {mode === 'diff' && (
              <>
                <OptionSelect value={compare} onValueChange={(v) => setCompare(v as Compare)} aria-label="Comparar com" className="h-8 w-[178px] text-xs">
                  <option value="previous">Comparar com a anterior</option>
                  <option value="current" disabled={isLatest}>Comparar com a atual</option>
                </OptionSelect>
                <Button variant="ghost" size="icon-xs" onClick={() => setLayout((l) => l === 'unified' ? 'split' : 'unified')} aria-label={layout === 'unified' ? 'Vista lado a lado' : 'Vista unificada'} className="hidden sm:inline-flex">
                  {layout === 'unified' ? <Columns2 /> : <Rows3 />}
                </Button>
              </>
            )}
            <Button variant="ghost" size="icon-xs" aria-label="Copiar conteúdo desta versão" onClick={async () => { await navigator.clipboard.writeText(active.content); toast.success('Conteúdo copiado'); }}><Copy /></Button>
            {canEdit && !isLatest && <Button size="xs" variant="outline" onClick={() => setConfirm(true)}><RotateCcw /> Restaurar</Button>}
          </div>
        </div>
        <div className="flex-1 overflow-auto p-4">
          {mode === 'content' ? (
            <MarkdownPreview content={active.content} className="max-w-3xl" />
          ) : (
            <>
              <p className="mb-3 text-xs text-muted-foreground">
                {compare === 'previous'
                  ? previous ? <>O que mudou da versão {previous.version} para a {active.version}.</> : <>Conteúdo inicial do documento.</>
                  : <>O que mudou desde a versão {active.version} até à atual (v{project.version}).</>}
              </p>
              <DiffView before={before} after={after} mode={layout} />
            </>
          )}
        </div>
      </section>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restaurar a versão {active.version}?</AlertDialogTitle>
            <AlertDialogDescription>O conteúdo atual é substituído pelo desta versão e é criada uma nova versão (v{project.version + 1}). Nada se perde: podes voltar à atual pelo histórico.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); void restore(); }} disabled={restoring}>{restoring && <Loader2 className="animate-spin" />}Restaurar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
