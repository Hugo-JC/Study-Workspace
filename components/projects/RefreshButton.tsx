'use client';

import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { timeAgo } from '@/lib/projects/time';

/** Refresh button that spins while loading and shows when data was last synced. */
export function RefreshButton({ onRefresh, loading, lastUpdated, label = 'Atualizar', compact }: { onRefresh: () => unknown; loading?: boolean; lastUpdated?: number | null; label?: string; compact?: boolean }) {
  const [, tick] = useState(0);
  const [pressed, setPressed] = useState(false);
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(id); }, []);
  const spinning = loading || pressed;

  async function handle() {
    setPressed(true);
    try { await onRefresh(); } finally { setTimeout(() => setPressed(false), 450); }
  }

  const button = (
    <Button type="button" variant="outline" size={compact ? 'icon-sm' : 'sm'} onClick={handle} disabled={spinning} aria-label={label}>
      <RefreshCw className={cn('transition-transform', spinning && 'animate-spin')} />
      {!compact && <span>{spinning ? 'A atualizar...' : label}</span>}
    </Button>
  );
  return (
    <Tooltip>
      <TooltipTrigger render={button} />
      <TooltipContent>{lastUpdated ? `Sincronizado ${timeAgo(new Date(lastUpdated))}` : 'Procurar alterações'}</TooltipContent>
    </Tooltip>
  );
}
