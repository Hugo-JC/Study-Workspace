'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  Archive,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FilePlus2,
  FileText,
  FolderOpen,
  GraduationCap,
  Home,
  Lock,
  LockOpen,
  MoreHorizontal,
  Pencil,
  Plus,
  Settings,
  Share2,
  Sparkles,
  Star,
  StickyNote,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  isNotebookLockedForSession,
  SetNotebookLockDialog,
  UnlockNotebookDialog,
} from '@/components/notebooks/NotebookLockDialogs';
import { MascotLogo, NotebookIconBadge } from '@/components/shared/MascotLogo';
import { ShareNotebookDialog } from '@/components/projects/ShareNotebook';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { UserMenu } from '@/components/layout/UserMenu';
import {
  NOTEBOOK_COLOR_SWATCHES,
  NOTEBOOK_LUCIDE_ICONS,
  PAGE_EMOJI_ICONS,
} from '@/lib/customization/presets';
import { SPRING_SNAPPY, TRANSITION_FAST } from '@/lib/motion';
import { hasUnseenChanges, useSeenVersions, useSharedProjects } from '@/hooks/use-shared-projects';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { Notebook, Page } from '@/types/workspace';

const PRIMARY_LINKS = [
  { href: '/home', label: 'Início', Icon: Home },
  { href: '/notebooks', label: 'Cadernos', Icon: BookOpen },
  { href: '/notes', label: 'Notas', Icon: StickyNote },
  { href: '/projects', label: 'Projetos partilhados', Icon: Users },
  { href: '/library', label: 'Biblioteca', Icon: FolderOpen },
  { href: '/assistant', label: 'Assistente', Icon: Sparkles },
];

const STUDY_LINKS = [
  { href: '/study', label: 'Sala de Estudo', Icon: GraduationCap },
  { href: '/progress', label: 'Progresso', Icon: BarChart3 },
];

function NavItem({
  href,
  label,
  Icon,
  active,
  collapsed,
  isMobile,
  onNavigate,
  badge,
}: {
  badge?: number;
  href: string;
  label: string;
  Icon: typeof Home;
  active: boolean;
  collapsed: boolean;
  isMobile: boolean;
  onNavigate?: () => void;
}) {
  const linkEl = (
    <Link
      href={href}
      onClick={onNavigate}
      className={cn(
        'group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap transition-[color,transform] duration-150 ease-out active:scale-[0.98]',
        collapsed && !isMobile ? 'justify-center px-0' : '',
        active
          ? 'text-sidebar-accent-foreground'
          : 'text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground'
      )}
    >
      {active && (
        <motion.span
          layoutId={isMobile ? 'sidebar-active-nav-mobile' : 'sidebar-active-nav'}
          transition={SPRING_SNAPPY}
          aria-hidden="true"
          className="absolute inset-0 rounded-xl bg-sidebar-accent shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
        />
      )}
      <Icon
        className={cn(
          'relative z-10 h-[18px] w-[18px] shrink-0 transition-colors duration-150',
          active ? 'text-accent-teal' : 'text-muted-foreground group-hover:text-foreground'
        )}
        aria-hidden="true"
      />
      {(!collapsed || isMobile) && (
        <span className="relative z-10 flex-1 truncate">{label}</span>
      )}
      {badge ? (
        collapsed && !isMobile ? (
          <span
            className="absolute right-3 top-2 z-10 size-2 rounded-full bg-accent-teal ring-2 ring-sidebar"
            aria-label={`${badge} novidades`}
          />
        ) : (
          <span
            className="relative z-10 rounded-md bg-accent-teal/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-accent-teal"
            aria-label={`${badge} novidades`}
          >
            {badge}
          </span>
        )
      ) : null}
    </Link>
  );

  if (collapsed && !isMobile) {
    return (
      <Tooltip>
        <TooltipTrigger render={linkEl} />
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    );
  }

  return linkEl;
}

interface SidebarNotebookRowProps {
  notebook: Notebook;
  pages: Page[];
  isLocked: boolean;
  active: boolean;
  currentPath: string;
  expanded: boolean;
  onToggleExpand: () => void;
  onRequestUnlock: () => void;
  onCreatePage: () => void;
  onToggleFavorite: () => void;
  onManageLock: () => void;
  onLockNow: () => void;
  onEdit: () => void;
  onShare: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onNavigate?: () => void;
}

function SidebarNotebookRow({
  notebook,
  pages,
  isLocked,
  active,
  currentPath,
  expanded,
  onToggleExpand,
  onRequestUnlock,
  onCreatePage,
  onToggleFavorite,
  onManageLock,
  onLockNow,
  onEdit,
  onShare,
  onArchive,
  onDelete,
  onNavigate,
}: SidebarNotebookRowProps) {
  const rootPages = isLocked ? [] : pages.slice(0, 6);

  return (
    <div className="space-y-0.5">
      <div
        className={cn(
          'group/nb relative flex items-center gap-1 rounded-xl px-1.5 py-1 text-[13px] font-medium transition-colors duration-150',
          active
            ? 'bg-sidebar-accent text-foreground'
            : 'text-muted-foreground hover:bg-sidebar-accent/55 hover:text-foreground'
        )}
      >
        {isLocked ? (
          <button
            type="button"
            onClick={onRequestUnlock}
            aria-label={`Desbloquear ${notebook.title}`}
            title="Caderno trancado — clica para introduzir o PIN"
            className="inline-flex h-6 w-5 shrink-0 items-center justify-center rounded-md text-accent-teal/90 transition-colors hover:bg-surface-hover/70"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleExpand}
            aria-expanded={expanded}
            aria-label={expanded ? `Recolher páginas de ${notebook.title}` : `Expandir páginas de ${notebook.title}`}
            className="inline-flex h-6 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground/75 transition-colors hover:bg-surface-hover/70 hover:text-foreground"
          >
            <ChevronRight
              className={cn(
                'h-3.5 w-3.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]',
                expanded && 'rotate-90 text-foreground'
              )}
              aria-hidden="true"
            />
          </button>
        )}

        {isLocked ? (
          <button
            type="button"
            onClick={onRequestUnlock}
            className="flex min-w-0 flex-1 items-center gap-2 py-0.5 text-left outline-none"
          >
            <NotebookIconBadge
              icon={notebook.icon}
              color={notebook.color}
              size="xs"
            />
            <span className="truncate">{notebook.title}</span>
          </button>
        ) : (
          <Link
            href={`/notebooks/${notebook.id}`}
            onClick={onNavigate}
            className="flex min-w-0 flex-1 items-center gap-2 py-0.5 outline-none"
          >
            <NotebookIconBadge
              icon={notebook.icon}
              color={notebook.color}
              size="xs"
            />
            <span className="truncate">{notebook.title}</span>
          </Link>
        )}

        {notebook.lock_enabled && !isLocked && (
          <LockOpen
            className="h-3 w-3 shrink-0 text-accent-teal/80 group-hover/nb:hidden"
            aria-label="Desbloqueado nesta sessão"
          />
        )}

        {notebook.is_favorite && (
          <Star
            className="h-3 w-3 shrink-0 fill-warning text-warning transition-opacity duration-150 group-hover/nb:opacity-0 group-focus-within/nb:opacity-0"
            aria-hidden="true"
          />
        )}

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                aria-label={`Opções de ${notebook.title}`}
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-[opacity,background-color,color] duration-150 hover:bg-surface-hover hover:text-foreground focus-visible:opacity-100 group-hover/nb:opacity-100 data-[popup-open]:opacity-100"
              />
            }
          >
            <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="right" sideOffset={8} className="w-56">
            <DropdownMenuGroup>
              {isLocked ? (
                <DropdownMenuItem onClick={onRequestUnlock}>
                  <LockOpen /> Desbloquear caderno
                </DropdownMenuItem>
              ) : (
                <>
                  <DropdownMenuItem render={<Link href={`/notebooks/${notebook.id}`} onClick={onNavigate} />}>
                    <ExternalLink /> Abrir caderno
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={onCreatePage}>
                    <FilePlus2 /> Nova página
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={onToggleFavorite}>
                    <Star className={cn(notebook.is_favorite && 'fill-warning text-warning')} />
                    {notebook.is_favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={onEdit}>
                    <Pencil /> Personalizar
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={onShare}>
                    <Share2 /> Partilhar
                  </DropdownMenuItem>
                </>
              )}
              {notebook.lock_enabled && !isLocked && (
                <DropdownMenuItem onClick={onLockNow}>
                  <Lock /> Voltar a trancar
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={onManageLock}>
                <Lock /> {notebook.lock_enabled ? 'Gerir código PIN' : 'Trancar com PIN'}
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={onArchive}>
                <Archive /> Arquivar
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onClick={onDelete}>
                <Trash2 /> Eliminar
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <AnimatePresence initial={false}>
        {expanded && !isLocked && (
          <motion.div
            key="pages-tree"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={TRANSITION_FAST}
            className="overflow-hidden pl-4"
          >
            <div className="space-y-0.5 py-0.5 pl-2">
              {rootPages.length === 0 ? (
                <p className="px-2 py-1 text-[11px] text-muted-foreground/70">
                  Sem páginas ainda
                </p>
              ) : (
                rootPages.map((pg) => {
                  const pgActive = currentPath === `/pages/${pg.id}`;
                  return (
                    <Link
                      key={pg.id}
                      href={`/pages/${pg.id}`}
                      onClick={onNavigate}
                      className={cn(
                        'flex items-center gap-2 rounded-lg px-2 py-1 text-xs transition-colors duration-150',
                        pgActive
                          ? 'bg-sidebar-accent/90 font-medium text-foreground'
                          : 'text-muted-foreground hover:bg-sidebar-accent/45 hover:text-foreground'
                      )}
                    >
                      {pg.icon && pg.icon.length <= 4 ? (
                        <span className="w-3.5 shrink-0 text-center text-[11px] leading-none" aria-hidden="true">
                          {pg.icon}
                        </span>
                      ) : (
                        <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground/75" aria-hidden="true" />
                      )}
                      <span className="truncate">{pg.title || 'Sem título'}</span>
                    </Link>
                  );
                })
              )}
              {pages.length > 6 && (
                <Link
                  href={`/notebooks/${notebook.id}`}
                  onClick={onNavigate}
                  className="block px-2 py-0.5 text-[11px] font-medium text-accent-teal hover:underline"
                >
                  +{pages.length - 6} mais páginas
                </Link>
              )}
              <button
                type="button"
                onClick={onCreatePage}
                className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left text-[11px] font-medium text-muted-foreground/80 transition-colors hover:bg-sidebar-accent/45 hover:text-foreground"
              >
                <Plus className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Nova página</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const mobileNavOpen = useUIStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUIStore((s) => s.setMobileNavOpen);
  const setQuickCreateOpen = useUIStore((s) => s.setQuickCreateOpen);
  const unlockedNotebookIds = useUIStore((s) => s.unlockedNotebookIds);
  const lockNotebook = useUIStore((s) => s.lockNotebook);

  const notebooks = useWorkspaceStore((s) => s.data.notebooks);
  const allPages = useWorkspaceStore((s) => s.data.pages);
  const updateNotebook = useWorkspaceStore((s) => s.updateNotebook);
  const deleteNotebook = useWorkspaceStore((s) => s.deleteNotebook);
  const createPage = useWorkspaceStore((s) => s.createPage);

  const { data: shared } = useSharedProjects();
  const seen = useSeenVersions();
  const sharedBadge =
    (shared?.invitations.length ?? 0) +
    (shared?.projects.filter((p) => hasUnseenChanges(p, seen, shared.userId)).length ?? 0);

  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});
  const [shareTarget, setShareTarget] = useState<Notebook | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Notebook | null>(null);
  const [lockTarget, setLockTarget] = useState<Notebook | null>(null);
  const [unlockTarget, setUnlockTarget] = useState<Notebook | null>(null);
  const [editTarget, setEditTarget] = useState<Notebook | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editColor, setEditColor] = useState('#2DD4BF');
  const [editIcon, setEditIcon] = useState('BookOpen');

  const quickNotebooks = notebooks
    .filter((n) => !n.archived_at)
    .sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite))
    .slice(0, 6);

  const activePageId = pathname.startsWith('/pages/') ? pathname.split('/')[2] : null;
  const activePageNotebookId = activePageId
    ? allPages.find((p) => p.id === activePageId)?.notebook_id
    : null;

  const isNotebookExpanded = (nbId: string) => {
    if (nbId in expandedMap) return expandedMap[nbId];
    return pathname === `/notebooks/${nbId}` || activePageNotebookId === nbId;
  };

  const toggleNotebookExpand = (nbId: string) => {
    setExpandedMap((prev) => ({
      ...prev,
      [nbId]: !isNotebookExpanded(nbId),
    }));
  };

  const openEditModal = (nb: Notebook) => {
    setEditTarget(nb);
    setEditTitle(nb.title);
    setEditColor(nb.color || '#2DD4BF');
    setEditIcon(nb.icon || 'BookOpen');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !editTitle.trim()) return;
    updateNotebook(editTarget.id, {
      title: editTitle.trim(),
      color: editColor,
      icon: editIcon,
    });
    toast.success('Caderno atualizado');
    setEditTarget(null);
  };

  const handleArchiveNotebook = (nb: Notebook) => {
    updateNotebook(nb.id, { archived_at: new Date().toISOString() });
    toast.success(`"${nb.title}" arquivado`, {
      action: {
        label: 'Anular',
        onClick: () => updateNotebook(nb.id, { archived_at: null }),
      },
    });
  };

  const renderContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between bg-sidebar">
      <div className="flex-1 space-y-7 overflow-y-auto px-3.5 py-5">
        {/* Brand */}
        <div
          className={cn(
            'flex items-center',
            collapsed && !isMobile ? 'justify-center' : 'justify-between px-2'
          )}
        >
          {(!collapsed || isMobile) && (
            <Link
              href="/home"
              onClick={() => isMobile && setMobileNavOpen(false)}
              className="flex items-center gap-2.5 font-heading text-[15px] font-bold tracking-tight text-foreground whitespace-nowrap transition-opacity hover:opacity-85"
            >
              <MascotLogo size={28} mood="happy" />
              <span>Study Workspace</span>
            </Link>
          )}
          {!isMobile && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={collapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-muted-foreground transition-[background-color,color,transform] duration-150 hover:bg-sidebar-accent hover:text-foreground active:scale-95"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Primary Workspace Navigation */}
        <nav aria-label="Navegação principal" className="space-y-1">
          {PRIMARY_LINKS.map(({ href, label, Icon }) => {
            const active =
              pathname === href ||
              pathname.startsWith(`${href}/`) ||
              (href === '/notebooks' && pathname.startsWith('/pages/'));
            return (
              <NavItem
                key={href}
                href={href}
                label={label}
                Icon={Icon}
                active={active}
                collapsed={collapsed}
                isMobile={isMobile}
                onNavigate={() => isMobile && setMobileNavOpen(false)}
                badge={href === '/projects' ? sharedBadge : undefined}
              />
            );
          })}
        </nav>

        {/* Notebook-first Quick Access with Expandable Tree & Dropdown Menu */}
        {(!collapsed || isMobile) && (
          <div className="space-y-2">
            <div className="flex items-center justify-between px-2.5">
              <p className="text-[11px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
                Cadernos
              </p>
              <button
                type="button"
                onClick={() => {
                  if (isMobile) setMobileNavOpen(false);
                  setQuickCreateOpen(true);
                }}
                aria-label="Criar novo caderno ou página"
                className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-muted-foreground transition-[background-color,color,transform] duration-150 hover:bg-sidebar-accent hover:text-foreground active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            {quickNotebooks.length === 0 ? (
              <p className="px-2.5 text-xs text-muted-foreground">
                Sem cadernos ativos.
              </p>
            ) : (
              <div className="space-y-0.5">
                {quickNotebooks.map((nb) => {
                  const locked = isNotebookLockedForSession(nb, unlockedNotebookIds);
                  const nbPages = locked
                    ? []
                    : allPages.filter(
                        (p) => p.notebook_id === nb.id && !p.parent_page_id
                      );
                  return (
                    <SidebarNotebookRow
                      key={nb.id}
                      notebook={nb}
                      pages={nbPages}
                      isLocked={locked}
                      active={pathname === `/notebooks/${nb.id}`}
                      currentPath={pathname}
                      expanded={!locked && isNotebookExpanded(nb.id)}
                      onToggleExpand={() => toggleNotebookExpand(nb.id)}
                      onRequestUnlock={() => setUnlockTarget(nb)}
                      onCreatePage={() => {
                        const created = createPage({
                          notebookId: nb.id,
                          title: 'Sem título',
                        });
                        if (isMobile) setMobileNavOpen(false);
                        router.push(`/pages/${created.id}`);
                      }}
                      onToggleFavorite={() =>
                        updateNotebook(nb.id, { is_favorite: !nb.is_favorite })
                      }
                      onManageLock={() => setLockTarget(nb)}
                      onLockNow={() => {
                        lockNotebook(nb.id);
                        setExpandedMap((prev) => ({ ...prev, [nb.id]: false }));
                        toast.success(`"${nb.title}" trancado.`);
                      }}
                      onEdit={() => openEditModal(nb)}
                      onShare={() => setShareTarget(nb)}
                      onArchive={() => handleArchiveNotebook(nb)}
                      onDelete={() => setDeleteTarget(nb)}
                      onNavigate={() => isMobile && setMobileNavOpen(false)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Study & Progress Navigation */}
        <nav aria-label="Estudo ativo" className="space-y-1">
          {(!collapsed || isMobile) && (
            <p className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
              Estudo
            </p>
          )}
          {STUDY_LINKS.map(({ href, label, Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <NavItem
                key={href}
                href={href}
                label={label}
                Icon={Icon}
                active={active}
                collapsed={collapsed}
                isMobile={isMobile}
                onNavigate={() => isMobile && setMobileNavOpen(false)}
              />
            );
          })}
        </nav>
      </div>

      {/* Bottom Settings & Profile */}
      <div className="space-y-2 border-t border-sidebar-border/60 px-3.5 py-4">
        <NavItem
          href="/settings"
          label="Definições"
          Icon={Settings}
          active={pathname === '/settings'}
          collapsed={collapsed}
          isMobile={isMobile}
          onNavigate={() => isMobile && setMobileNavOpen(false)}
        />

        <UserMenu
          collapsed={collapsed && !isMobile}
          onNavigate={() => isMobile && setMobileNavOpen(false)}
        />
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      {/* Desktop persistent sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 flex-col border-r border-sidebar-border/60 transition-[width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] md:flex',
          collapsed ? 'w-[76px]' : 'w-[258px]'
        )}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile drawer using Shadcn Sheet */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent
          side="left"
          className="w-[292px] max-w-[85vw] p-0 md:hidden"
        >
          <SheetTitle className="sr-only">Menu de navegação</SheetTitle>
          {renderContent(true)}
        </SheetContent>
      </Sheet>

      {/* Quick Customize Notebook Dialog */}
      <Dialog open={editTarget !== null} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Personalizar caderno</DialogTitle>
            <DialogDescription>
              Altera o título, a cor de destaque e o ícone sem sair da página atual.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="sidebar-nb-title" className="block text-xs font-medium text-muted-foreground">
                Nome do caderno
              </label>
              <Input
                id="sidebar-nb-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                autoFocus
                placeholder="Ex.: Engenharia de Software"
              />
            </div>

            <div className="space-y-2 rounded-xl bg-surface-elevated/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">Cor</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {NOTEBOOK_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.value}
                      type="button"
                      onClick={() => setEditColor(sw.value)}
                      aria-label={sw.label}
                      className={cn(
                        'h-5 w-5 rounded-full transition-transform duration-150',
                        editColor === sw.value
                          ? 'scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-surface'
                          : 'hover:scale-105'
                      )}
                      style={{ backgroundColor: sw.value }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-6 gap-1.5 pt-1">
                {NOTEBOOK_LUCIDE_ICONS.slice(0, 6).map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setEditIcon(ic)}
                    aria-label={`Ícone ${ic}`}
                    className={cn(
                      'flex h-8 items-center justify-center rounded-lg transition-all duration-150',
                      editIcon === ic
                        ? 'bg-accent ring-2 ring-accent-teal'
                        : 'bg-surface/60 hover:bg-surface-hover'
                    )}
                  >
                    <NotebookIconBadge icon={ic} color={editColor} size="xs" />
                  </button>
                ))}
                {PAGE_EMOJI_ICONS.slice(0, 6).map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setEditIcon(em)}
                    className={cn(
                      'flex h-8 items-center justify-center rounded-lg text-sm transition-all duration-150',
                      editIcon === em
                        ? 'bg-accent ring-2 ring-accent-teal'
                        : 'bg-surface/60 hover:bg-surface-hover'
                    )}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                Cancelar
              </Button>
              <Button type="submit">Guardar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Share Notebook Dialog */}
      {shareTarget && (
        <ShareNotebookDialog
          notebook={shareTarget}
          open
          onOpenChange={(open) => !open && setShareTarget(null)}
        />
      )}

      {/* Set / Manage Notebook PIN Lock Dialog */}
      {lockTarget && (
        <SetNotebookLockDialog
          notebook={lockTarget}
          open
          onOpenChange={(open) => !open && setLockTarget(null)}
        />
      )}

      {/* Unlock Notebook Dialog (from Sidebar click) */}
      {unlockTarget && (
        <UnlockNotebookDialog
          notebook={unlockTarget}
          open
          onOpenChange={(open) => !open && setUnlockTarget(null)}
          onUnlocked={() => {
            if (mobileNavOpen) setMobileNavOpen(false);
            router.push(`/notebooks/${unlockTarget.id}`);
          }}
        />
      )}

      {/* Delete Confirmation AlertDialog */}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar &ldquo;{deleteTarget?.title}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              O caderno e as respetivas páginas, pastas e quizzes associados serão removidos permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (deleteTarget) {
                  const deletedTitle = deleteTarget.title;
                  const wasHere =
                    pathname === `/notebooks/${deleteTarget.id}` ||
                    activePageNotebookId === deleteTarget.id;
                  deleteNotebook(deleteTarget.id);
                  toast.success(`"${deletedTitle}" eliminado`);
                  setDeleteTarget(null);
                  if (wasHere) router.push('/notebooks');
                }
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MotionConfig>
  );
}
