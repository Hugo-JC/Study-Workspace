'use client';

import { Fragment, useMemo, useState } from 'react';
import { ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { collapseDiff, diffLines, diffStats, type DiffOp } from '@/lib/projects/diff';

export function DiffStat({ added, removed, className }: { added: number; removed: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums', className)}>
      <span className="text-success">+{added}</span>
      <span className="text-danger">−{removed}</span>
    </span>
  );
}

export function useDiff(before: string, after: string) {
  return useMemo(() => {
    const ops = diffLines(before, after);
    return { ops, stats: diffStats(ops) };
  }, [before, after]);
}

function Line({ op, side }: { op: DiffOp; side?: 'old' | 'new' }) {
  const no = side === 'old' ? op.oldNo : side === 'new' ? op.newNo : op.newNo ?? op.oldNo;
  return (
    <div className={cn('flex min-h-6 font-mono text-[12.5px] leading-6', op.type === 'add' && 'bg-success/10', op.type === 'del' && 'bg-danger/10')}>
      <span className="w-10 shrink-0 select-none pr-2 text-right text-[11px] text-muted-foreground/60">{no ?? ''}</span>
      <span className={cn('w-5 shrink-0 select-none text-center', op.type === 'add' ? 'text-success' : op.type === 'del' ? 'text-danger' : 'text-transparent')}>{op.type === 'add' ? '+' : op.type === 'del' ? '−' : ' '}</span>
      <span className={cn('min-w-0 flex-1 whitespace-pre-wrap break-words pr-3', op.type === 'same' && 'text-muted-foreground')}>{op.text || ' '}</span>
    </div>
  );
}

function pairRows(ops: DiffOp[]) {
  const rows: { left?: DiffOp; right?: DiffOp }[] = [];
  let i = 0;
  while (i < ops.length) {
    if (ops[i].type === 'same') { rows.push({ left: ops[i], right: ops[i] }); i++; continue; }
    const dels: DiffOp[] = []; const adds: DiffOp[] = [];
    while (i < ops.length && ops[i].type === 'del') dels.push(ops[i++]);
    while (i < ops.length && ops[i].type === 'add') adds.push(ops[i++]);
    for (let k = 0; k < Math.max(dels.length, adds.length); k++) rows.push({ left: dels[k], right: adds[k] });
  }
  return rows;
}

export function DiffView({ before, after, mode = 'unified', className }: { before: string; after: string; mode?: 'unified' | 'split'; className?: string }) {
  const { ops, stats } = useDiff(before, after);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const chunks = useMemo(() => collapseDiff(ops, 3), [ops]);

  if (stats.added === 0 && stats.removed === 0) {
    return <div className={cn('flex items-center justify-center rounded-xl border border-dashed border-border py-10 text-sm text-muted-foreground', className)}>Sem diferenças no conteúdo.</div>;
  }

  // Rebuild the visible op list, expanding gaps the user opened.
  let cursor = 0;
  const parts: { key: number; ops?: DiffOp[]; gap?: { index: number; count: number; ops: DiffOp[] } }[] = [];
  chunks.forEach((chunk, index) => {
    if (chunk.type === 'ops') { parts.push({ key: index, ops: chunk.ops }); cursor += chunk.ops.length; }
    else { parts.push({ key: index, gap: { index, count: chunk.count, ops: ops.slice(cursor, cursor + chunk.count) } }); cursor += chunk.count; }
  });

  return (
    <div className={cn('overflow-hidden rounded-xl border border-border bg-surface', className)}>
      {parts.map((part) => {
        if (part.gap && !expanded.has(part.gap.index)) {
          return (
            <button key={part.key} type="button" onClick={() => setExpanded((s) => new Set(s).add(part.gap!.index))} className="flex w-full items-center gap-2 border-y border-border/60 bg-surface-elevated/50 px-3 py-1 text-[11px] text-muted-foreground transition-colors first:border-t-0 last:border-b-0 hover:bg-surface-hover hover:text-foreground">
              <ChevronsUpDown className="size-3" /> {part.gap.count} {part.gap.count === 1 ? 'linha sem alterações' : 'linhas sem alterações'}
            </button>
          );
        }
        const list = part.ops ?? part.gap!.ops;
        if (mode === 'split') {
          return (
            <div key={part.key} className="grid grid-cols-2 divide-x divide-border">
              {pairRows(list).map((row, idx) => (
                <Fragment key={idx}>
                  {row.left ? <Line op={row.left.type === 'same' ? row.left : row.left} side="old" /> : <div className="min-h-6 bg-surface-elevated/40" />}
                  {row.right ? <Line op={row.right} side="new" /> : <div className="min-h-6 bg-surface-elevated/40" />}
                </Fragment>
              ))}
            </div>
          );
        }
        return <div key={part.key}>{list.map((op, idx) => <Line key={idx} op={op} />)}</div>;
      })}
    </div>
  );
}
