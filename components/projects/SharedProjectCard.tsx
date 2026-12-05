'use client';

import Link from 'next/link';
import { CheckSquare, Eye, MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import { KIND_LABEL, type SharedProject } from '@/lib/projects/client';
import { parseTasks } from '@/lib/projects/markdown';
import { timeAgo } from '@/lib/projects/time';
import { UserAvatar } from '@/components/projects/UserAvatar';

function excerpt(markdown: string) {
  return markdown
    .split('\n')
    .map((line) => line.replace(/^#{1,6}\s+/, '').replace(/^\s*[-*+]\s+(\[[ xX]\]\s*)?/, '').replace(/[*_`>]/g, '').trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(' · ');
}

export function SharedProjectCard({ project, unseen, view = 'grid' }: { project: SharedProject; unseen?: boolean; view?: 'grid' | 'list' }) {
  const tasks = parseTasks(project.content);
  const done = tasks.filter((t) => t.done).length;
  const editor = project.last_editor_name || project.owner_name;

  if (view === 'list') {
    return (
      <Link href={`/projects/${project.id}`} className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-hover/50 focus-visible:bg-surface-hover/50 outline-none">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-elevated text-lg">{project.icon}</span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 truncate text-sm font-medium text-foreground">
            <span className="truncate">{project.title}</span>
            {unseen && <span className="size-1.5 shrink-0 rounded-full bg-accent-teal" aria-label="Alterações por ver" />}
          </p>
          <p className="truncate text-xs text-muted-foreground">{KIND_LABEL[project.kind]} · {editor} editou {timeAgo(project.updated_at)}</p>
        </div>
        <div className="hidden shrink-0 items-center gap-3 text-xs text-muted-foreground sm:flex">
          {tasks.length > 0 && <span className="flex items-center gap-1 tabular-nums"><CheckSquare className="size-3.5" />{done}/{tasks.length}</span>}
          {project.open_comments > 0 && <span className="flex items-center gap-1 tabular-nums"><MessageSquare className="size-3.5" />{project.open_comments}</span>}
          <span className="tabular-nums">{project.member_count} {project.member_count === 1 ? 'membro' : 'membros'}</span>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={`/projects/${project.id}`}
      className={cn(
        'surface-card group relative flex min-h-[188px] flex-col overflow-hidden rounded-2xl outline-none transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-float)] focus-visible:ring-3 focus-visible:ring-ring',
      )}
    >
      <div className="flex items-start justify-between gap-3 p-4 pb-0">
        <span className="flex size-11 items-center justify-center rounded-xl bg-surface-elevated text-2xl transition-transform duration-200 group-hover:scale-105">{project.icon}</span>
        <div className="flex items-center gap-1.5">
          {unseen && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">
              <span className="size-1.5 rounded-full bg-accent-teal" /> Atualizado
            </span>
          )}
          {project.role === 'viewer' && <span className="inline-flex items-center gap-1 rounded-full bg-surface-elevated px-2 py-0.5 text-[11px] text-muted-foreground"><Eye className="size-3" /> Leitura</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 px-4 pt-3">
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{KIND_LABEL[project.kind]}</p>
        <h3 className="line-clamp-1 font-heading text-[15px] font-semibold text-foreground">{project.title}</h3>
        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{project.description || excerpt(project.content) || 'Ainda sem conteúdo.'}</p>
      </div>
      {tasks.length > 0 && (
        <div className="flex items-center gap-2 px-4 pt-3">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-elevated">
            <div className="h-full rounded-full bg-accent-teal transition-[width] duration-500" style={{ width: `${Math.round((done / tasks.length) * 100)}%` }} />
          </div>
          <span className="text-[11px] tabular-nums text-muted-foreground">{done}/{tasks.length}</span>
        </div>
      )}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/70 px-4 py-2.5 text-[11px] text-muted-foreground">
        <span className="flex min-w-0 items-center gap-1.5">
          <UserAvatar name={editor} seed={project.last_editor_id || project.owner_id} size="xs" className="ring-0" />
          <span className="truncate">{editor} · {timeAgo(project.updated_at)}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2.5 tabular-nums">
          {project.open_comments > 0 && <span className="flex items-center gap-1"><MessageSquare className="size-3" />{project.open_comments}</span>}
          <span>v{project.version}</span>
        </span>
      </div>
    </Link>
  );
}

export function SharedProjectCardSkeleton() {
  return (
    <div className="surface-card flex min-h-[188px] flex-col gap-3 rounded-2xl p-4">
      <div className="size-11 animate-pulse rounded-xl bg-surface-elevated" />
      <div className="h-3 w-16 animate-pulse rounded bg-surface-elevated" />
      <div className="h-4 w-2/3 animate-pulse rounded bg-surface-elevated" />
      <div className="h-3 w-full animate-pulse rounded bg-surface-elevated" />
    </div>
  );
}
