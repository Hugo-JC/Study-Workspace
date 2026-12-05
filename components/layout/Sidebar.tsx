'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  GraduationCap,
  Home,
  Plus,
  Settings,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { MascotLogo, NotebookIconBadge } from '@/components/shared/MascotLogo';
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
import { hasUnseenChanges, useSeenVersions, useSharedProjects } from '@/hooks/use-shared-projects';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

const PRIMARY_LINKS = [
  { href: '/home', label: 'Início', Icon: Home },
  { href: '/notebooks', label: 'Cadernos', Icon: BookOpen },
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
      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 active:scale-[0.98] text-sm font-medium transition-all duration-150 whitespace-nowrap ${
        collapsed && !isMobile ? 'justify-center px-0' : ''
      } ${
        active
          ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
          : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground'
      }`}
    >
      <Icon
        className={`h-[18px] w-[18px] shrink-0 transition-colors ${
          active ? 'text-accent-teal' : 'text-muted-foreground group-hover:text-foreground'
        }`}
        aria-hidden="true"
      />
      {(!collapsed || isMobile) && <span className="flex-1 truncate">{label}</span>}
      {badge ? (
        collapsed && !isMobile
          ? <span className="absolute right-3 top-2 size-2 rounded-full bg-accent-teal ring-2 ring-sidebar" aria-label={`${badge} novidades`} />
          : <span className="rounded-full bg-accent-teal/15 px-1.5 text-[11px] font-semibold tabular-nums text-accent-teal" aria-label={`${badge} novidades`}>{badge}</span>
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

export function Sidebar() {
  const pathname = usePathname();
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const mobileNavOpen = useUIStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUIStore((s) => s.setMobileNavOpen);
  const setQuickCreateOpen = useUIStore((s) => s.setQuickCreateOpen);

  const notebooks = useWorkspaceStore((s) => s.data.notebooks);
  const { data: shared } = useSharedProjects();
  const seen = useSeenVersions();
  const sharedBadge = (shared?.invitations.length ?? 0) + (shared?.projects.filter((p) => hasUnseenChanges(p, seen, shared.userId)).length ?? 0);

  const quickNotebooks = notebooks
    .filter((n) => !n.archived_at)
    .sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite))
    .slice(0, 6);

  const renderContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between bg-sidebar">
      <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-7">
        {/* Brand */}
        <div
          className={`flex items-center ${
            collapsed && !isMobile ? 'justify-center' : 'justify-between px-2'
          }`}
        >
          {(!collapsed || isMobile) && (
            <Link
              href="/home"
              onClick={() => isMobile && setMobileNavOpen(false)}
              className="flex items-center gap-2.5 font-heading text-[15px] font-bold tracking-tight text-foreground whitespace-nowrap"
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
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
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

        {/* Notebook-first Quick Access */}
        {(!collapsed || isMobile) && (
          <div className="space-y-2">
            <div className="flex items-center justify-between px-2.5">
              <p className="text-[11px] font-semibold tracking-wider uppercase text-muted-foreground/80">
                Cadernos
              </p>
              <button
                type="button"
                onClick={() => {
                  if (isMobile) setMobileNavOpen(false);
                  setQuickCreateOpen(true);
                }}
                aria-label="Criar novo caderno ou página"
                className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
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
                  const active = pathname === `/notebooks/${nb.id}`;
                  return (
                    <Link
                      key={nb.id}
                      href={`/notebooks/${nb.id}`}
                      onClick={() => isMobile && setMobileNavOpen(false)}
                      className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                        active
                          ? 'bg-sidebar-accent text-foreground'
                          : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <NotebookIconBadge
                          icon={nb.icon}
                          color={nb.color}
                          size="xs"
                        />
                        <span className="truncate">{nb.title}</span>
                      </span>
                      {nb.is_favorite && (
                        <Star
                          className="h-3.5 w-3.5 shrink-0 fill-warning text-warning"
                          aria-hidden="true"
                        />
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Study & Progress Navigation */}
        <nav aria-label="Estudo ativo" className="space-y-1">
          {(!collapsed || isMobile) && (
            <p className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider uppercase text-muted-foreground/80">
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
      <div className="border-t border-sidebar-border px-3.5 py-4 space-y-2">
        <NavItem
          href="/settings"
          label="Definições"
          Icon={Settings}
          active={pathname === '/settings'}
          collapsed={collapsed}
          isMobile={isMobile}
          onNavigate={() => isMobile && setMobileNavOpen(false)}
        />

        <UserMenu collapsed={collapsed && !isMobile} onNavigate={() => isMobile && setMobileNavOpen(false)} />
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={`hidden md:flex shrink-0 flex-col border-r border-sidebar-border transition-all duration-200 ease-out ${
          collapsed ? 'w-[76px]' : 'w-[256px]'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile drawer using Shadcn Sheet */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent
          side="left"
          className="w-[290px] max-w-[85vw] p-0 md:hidden"
        >
          <SheetTitle className="sr-only">Menu de navegação</SheetTitle>
          {renderContent(true)}
        </SheetContent>
      </Sheet>
    </>
  );
}
