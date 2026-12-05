'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import { RefreshButton } from '@/components/projects/RefreshButton';
import { SharedProjectCard, SharedProjectCardSkeleton } from '@/components/projects/SharedProjectCard';
import { useAccount } from '@/hooks/use-account';
import { hasUnseenChanges, useLastSynced, useSeenVersions, useSharedProjects } from '@/hooks/use-shared-projects';

/** Shared notebooks and pages, shown under the user's own notebooks. */
export function SharedWithYou() {
  const { data: account } = useAccount();
  const { data, error, mutate, isValidating, isLoading } = useSharedProjects();
  const seen = useSeenVersions();
  const syncedAt = useLastSynced();

  const items = useMemo(
    () => (data?.projects ?? []).filter((p) => p.kind === 'notebook' || p.kind === 'page').sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    [data],
  );
  const unseen = items.filter((p) => hasUnseenChanges(p, seen, data?.userId));

  if (!account || error) return null;
  if (!isLoading && items.length === 0) return null;

  return (
    <section aria-labelledby="shared-notebooks" className="flex flex-col gap-4 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 id="shared-notebooks" className="font-heading text-lg font-semibold text-foreground">Cadernos partilhados</h2>
          {unseen.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground animate-in fade-in zoom-in-95">
              <Sparkles className="size-3" /> {unseen.length} {unseen.length === 1 ? 'alteração nova' : 'com alterações novas'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <RefreshButton onRefresh={() => mutate()} loading={isValidating && !isLoading} lastUpdated={syncedAt} label="Atualizar" />
          <Link href="/projects" className="inline-flex h-9 items-center gap-1 rounded-xl px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground">
            Ver todos <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {isLoading && !data
          ? Array.from({ length: 3 }, (_, i) => <SharedProjectCardSkeleton key={i} />)
          : items.slice(0, 6).map((project) => <SharedProjectCard key={project.id} project={project} unseen={hasUnseenChanges(project, seen, data?.userId)} />)}
      </div>
    </section>
  );
}
