'use client';

import { memo } from 'react';
import Link from 'next/link';
import { Archive, ArchiveRestore, ExternalLink, FileText, Library, Lock, LockOpen, MoreHorizontal, Pencil, Share2, Star, Trash2 } from 'lucide-react';
import { NotebookIconBadge } from '@/components/shared/MascotLogo';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { getCoverGradient } from '@/lib/customization/presets';
import { timeAgo } from '@/lib/projects/time';
import { cn } from '@/lib/utils';
import type { Notebook } from '@/types/workspace';

export interface NotebookCardActions {
  onEdit: (notebook: Notebook) => void;
  onToggleFavorite: (notebook: Notebook) => void;
  onToggleArchive: (notebook: Notebook) => void;
  onShare: (notebook: Notebook) => void;
  onManageLock?: (notebook: Notebook) => void;
  onLockNow?: (notebook: Notebook) => void;
  onDelete: (notebook: Notebook) => void;
}

interface Props extends NotebookCardActions {
  notebook: Notebook;
  pageCount: number;
  sourceCount: number;
  recentPages: { id: string; title: string; icon?: string | null }[];
  isLocked?: boolean;
}

function NotebookMenu({ notebook, isLocked, onEdit, onToggleFavorite, onToggleArchive, onShare, onManageLock, onLockNow, onDelete, className }: Omit<Props, 'pageCount' | 'sourceCount' | 'recentPages'> & { className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" variant="ghost" size="icon-xs" aria-label={`Mais opções para ${notebook.title}`} className={className} />}>
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuItem render={<Link href={`/notebooks/${notebook.id}`} />}><ExternalLink /> {isLocked ? 'Desbloquear' : 'Abrir'}</DropdownMenuItem>
          {!isLocked && (
            <>
              <DropdownMenuItem onClick={() => onEdit(notebook)}><Pencil /> Personalizar</DropdownMenuItem>
              <DropdownMenuItem onClick={() => onToggleFavorite(notebook)}><Star /> {notebook.is_favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}</DropdownMenuItem>
              <DropdownMenuItem onClick={() => onShare(notebook)}><Share2 /> Partilhar</DropdownMenuItem>
            </>
          )}
          {notebook.lock_enabled && !isLocked && onLockNow && (
            <DropdownMenuItem onClick={() => onLockNow(notebook)}><Lock /> Voltar a trancar</DropdownMenuItem>
          )}
          {onManageLock && (
            <DropdownMenuItem onClick={() => onManageLock(notebook)}><Lock /> {notebook.lock_enabled ? 'Gerir código PIN' : 'Trancar com PIN'}</DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => onToggleArchive(notebook)}>{notebook.archived_at ? <ArchiveRestore /> : <Archive />} {notebook.archived_at ? 'Restaurar' : 'Arquivar'}</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => onDelete(notebook)}><Trash2 /> Eliminar</DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export const NotebookCard = memo(function NotebookCard(props: Props) {
  const { notebook, pageCount, sourceCount, recentPages, isLocked, onToggleFavorite, onShare } = props;
  const cover = getCoverGradient(notebook.cover) || `linear-gradient(135deg, ${notebook.color || '#2DD4BF'}40 0%, ${notebook.color || '#2DD4BF'}10 100%)`;

  return (
    <article className="surface-card card-interactive group relative flex flex-col overflow-hidden rounded-2xl hover:shadow-[var(--shadow-float)] focus-within:ring-2 focus-within:ring-ring/60">
      <Link href={`/notebooks/${notebook.id}`} className="absolute inset-0 z-0 rounded-2xl outline-none" aria-label={`Abrir ${notebook.title}`} />

      <div className="pointer-events-none relative h-24 w-full overflow-hidden">
        <div
          className="h-full w-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
          style={{ background: cover }}
        />
        <div className="pointer-events-auto absolute right-2 top-2 z-10 flex items-center gap-0.5 rounded-lg bg-surface/90 p-0.5 shadow-sm backdrop-blur-sm">
          {!isLocked && (
            <Tooltip>
              <TooltipTrigger render={<Button type="button" variant="ghost" size="icon-xs" aria-label={`Partilhar ${notebook.title}`} onClick={() => onShare(notebook)} />}>
                <Share2 />
              </TooltipTrigger>
              <TooltipContent>Partilhar</TooltipContent>
            </Tooltip>
          )}
          <NotebookMenu {...props} />
        </div>
      </div>

      <div className="pointer-events-none relative flex flex-1 flex-col px-4 pb-3">
        <div className="-mt-6 mb-2 flex items-end justify-between">
          <span className="rounded-2xl bg-surface p-1 shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-0.5">
            <NotebookIconBadge icon={notebook.icon} color={notebook.color} size="lg" />
          </span>
          <button
            type="button"
            onClick={() => onToggleFavorite(notebook)}
            aria-label={notebook.is_favorite ? `Remover ${notebook.title} dos favoritos` : `Adicionar ${notebook.title} aos favoritos`}
            aria-pressed={notebook.is_favorite}
            className={cn('pointer-events-auto relative z-10 flex size-8 items-center justify-center rounded-lg transition-[background-color,color,transform] duration-150 hover:bg-surface-hover active:scale-90', notebook.is_favorite ? 'text-warning' : 'text-muted-foreground')}
          >
            <Star className={cn('size-4 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]', notebook.is_favorite && 'scale-110 fill-warning')} />
          </button>
        </div>
        <h2 className="flex items-center gap-1.5 truncate font-heading text-[15px] font-semibold text-foreground">
          {notebook.lock_enabled && (
            isLocked
              ? <Lock className="size-3.5 shrink-0 text-accent-teal" aria-label="Trancado com PIN" />
              : <LockOpen className="size-3.5 shrink-0 text-accent-teal/80" aria-label="Desbloqueado nesta sessão" />
          )}
          <span className="truncate">{notebook.title}</span>
        </h2>
        <p className={cn('mt-1 line-clamp-2 min-h-[2.5em] text-xs leading-relaxed', notebook.description ? 'text-muted-foreground' : 'italic text-muted-foreground/60')}>
          {isLocked ? 'Protegido por PIN — introduz o código para ver as páginas.' : (notebook.description || 'Sem descrição')}
        </p>

        {!isLocked && recentPages.length > 0 && (
          <ul className="pointer-events-auto relative z-10 mt-3 flex flex-col gap-0.5">
            {recentPages.map((page) => (
              <li key={page.id}>
                <Link href={`/pages/${page.id}`} className="-mx-1.5 flex items-center gap-2 rounded-md px-1.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground">
                  {page.icon && page.icon.length <= 4 ? <span className="w-3.5 text-center text-[11px] leading-none">{page.icon}</span> : <FileText className="size-3.5 shrink-0" />}
                  <span className="truncate">{page.title || 'Sem título'}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-3 tabular-nums">
            <span className="flex items-center gap-1"><FileText className="size-3" />{isLocked ? '••' : pageCount}</span>
            <span className="flex items-center gap-1"><Library className="size-3" />{isLocked ? '••' : sourceCount}</span>
          </span>
          <span className="tabular-nums">{timeAgo(notebook.updated_at)}</span>
        </div>
      </div>
    </article>
  );
});

export const NotebookRow = memo(function NotebookRow(props: Props) {
  const { notebook, pageCount, sourceCount, isLocked, onToggleFavorite, onShare } = props;
  return (
    <div className="group relative flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-hover/50">
      <Link href={`/notebooks/${notebook.id}`} className="absolute inset-0" aria-label={`Abrir ${notebook.title}`} />
      <NotebookIconBadge icon={notebook.icon} color={notebook.color} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-sm font-medium text-foreground">
          {notebook.lock_enabled && (
            isLocked
              ? <Lock className="size-3.5 shrink-0 text-accent-teal" aria-label="Trancado com PIN" />
              : <LockOpen className="size-3.5 shrink-0 text-accent-teal/80" aria-label="Desbloqueado" />
          )}
          <span className="truncate">{notebook.title}</span>
          {notebook.is_favorite && <Star className="size-3 shrink-0 fill-warning text-warning" aria-label="Favorito" />}
        </p>
        {isLocked ? (
          <p className="truncate text-xs text-muted-foreground">Protegido por PIN</p>
        ) : (
          notebook.description && <p className="truncate text-xs text-muted-foreground">{notebook.description}</p>
        )}
      </div>
      <span className="hidden shrink-0 text-xs tabular-nums text-muted-foreground md:inline">{isLocked ? '••' : `${pageCount} pág. · ${sourceCount} fontes`}</span>
      <span className="hidden w-24 shrink-0 text-right text-xs tabular-nums text-muted-foreground sm:inline">{timeAgo(notebook.updated_at)}</span>
      <div className="relative z-10 flex shrink-0 items-center gap-0.5">
        <Button type="button" variant="ghost" size="icon-xs" aria-label={notebook.is_favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'} onClick={() => onToggleFavorite(notebook)}>
          <Star className={cn(notebook.is_favorite && 'fill-warning text-warning')} />
        </Button>
        {!isLocked && (
          <Button type="button" variant="ghost" size="icon-xs" aria-label={`Partilhar ${notebook.title}`} onClick={() => onShare(notebook)}><Share2 /></Button>
        )}
        <NotebookMenu {...props} />
      </div>
    </div>
  );
});

export function NotebookCardSkeleton() {
  return (
    <div className="surface-card overflow-hidden rounded-2xl">
      <div className="h-24 animate-pulse bg-surface-elevated" />
      <div className="flex flex-col gap-2 p-4">
        <div className="h-4 w-1/2 animate-pulse rounded bg-surface-elevated" />
        <div className="h-3 w-full animate-pulse rounded bg-surface-elevated" />
      </div>
    </div>
  );
}
