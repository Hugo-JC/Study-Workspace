'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  Menu,
  Mic,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Notifications } from '@/components/projects/Notifications';
import { useSharedProjects } from '@/hooks/use-shared-projects';
import { EASE_OUT_EXPO } from '@/lib/motion';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

export function Topbar() {
  const pathname = usePathname();
  const setMobileNavOpen = useUIStore((s) => s.setMobileNavOpen);
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const setQuickCreateOpen = useUIStore((s) => s.setQuickCreateOpen);
  const aiDrawerOpen = useUIStore((s) => s.aiDrawerOpen);
  const toggleAiDrawer = useUIStore((s) => s.toggleAiDrawer);
  const voiceDictationOpen = useUIStore((s) => s.voiceDictationOpen);
  const toggleVoiceDictation = useUIStore((s) => s.toggleVoiceDictation);

  const data = useWorkspaceStore((s) => s.data);
  const { data: shared } = useSharedProjects();
  const setTheme = useWorkspaceStore((s) => s.setTheme);
  const currentTheme = data.settings.theme;

  const breadcrumb = (() => {
    if (pathname === '/home') return [{ label: 'Início', href: '/home' }];
    if (pathname === '/projects') return [{ label: 'Projetos partilhados', href: '/projects' }];
    if (pathname.startsWith('/projects/')) {
      const id = pathname.split('/')[2];
      const project = shared?.projects.find((p) => p.id === id);
      return [
        { label: 'Projetos partilhados', href: '/projects' },
        { label: project ? `${project.icon} ${project.title}` : 'Projeto', href: pathname },
      ];
    }
    if (pathname === '/notes') return [{ label: 'Notas', href: '/notes' }];
    if (pathname === '/notebooks') return [{ label: 'Cadernos', href: '/notebooks' }];
    if (pathname.startsWith('/notebooks/')) {
      const id = pathname.split('/')[2];
      const nb = data.notebooks.find((n) => n.id === id);
      return [
        { label: 'Cadernos', href: '/notebooks' },
        { label: nb?.title || 'Caderno', href: pathname },
      ];
    }
    if (pathname.startsWith('/pages/')) {
      const id = pathname.split('/')[2];
      const page = data.pages.find((p) => p.id === id);
      const nb = page
        ? data.notebooks.find((n) => n.id === page.notebook_id)
        : null;
      return [
        { label: 'Cadernos', href: '/notebooks' },
        ...(nb ? [{ label: nb.title, href: `/notebooks/${nb.id}` }] : []),
        { label: page?.title || 'Página', href: pathname },
      ];
    }
    if (pathname === '/library') return [{ label: 'Biblioteca', href: '/library' }];
    if (pathname.startsWith('/library/')) {
      const id = pathname.split('/')[2];
      const src = data.sources.find((s) => s.id === id);
      return [
        { label: 'Biblioteca', href: '/library' },
        { label: src?.title || 'Fonte', href: pathname },
      ];
    }
    if (pathname === '/assistant') return [{ label: 'Assistente', href: '/assistant' }];
    if (pathname.startsWith('/study')) return [{ label: 'Sala de Estudo', href: '/study' }];
    if (pathname === '/progress') return [{ label: 'Progresso', href: '/progress' }];
    if (pathname === '/settings') return [{ label: 'Definições', href: '/settings' }];
    return [{ label: 'Workspace', href: '/home' }];
  })();

  const toggleQuickTheme = () => {
    const isDark =
      currentTheme === 'system'
        ? document.documentElement.classList.contains('dark')
        : currentTheme === 'dark';
    setTheme(isDark ? 'light' : 'dark');
  };

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border/50 bg-background px-2.5 sm:px-6 md:h-14 md:bg-background/85 md:backdrop-blur-md lg:px-8">
      {/* Left: Mobile trigger + Breadcrumbs */}
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Abrir navegação"
          className="h-10 w-10 shrink-0 md:hidden"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <nav aria-label="Localização atual" className="flex min-w-0 items-center gap-1.5 text-sm sm:gap-2">
          {breadcrumb.map((item, idx) => {
            const isLast = idx === breadcrumb.length - 1;
            return (
              <span
                key={item.href}
                className={`min-w-0 items-center gap-1.5 sm:gap-2 ${
                  isLast ? 'flex' : 'hidden sm:flex'
                }`}
              >
                {idx > 0 && (
                  <span className="hidden text-muted-foreground/45 sm:inline" aria-hidden="true">
                    /
                  </span>
                )}
                <Link
                  href={item.href}
                  className={`truncate whitespace-nowrap transition-colors duration-150 ${
                    isLast
                      ? 'font-heading font-semibold text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {item.label}
                </Link>
              </span>
            );
          })}
        </nav>
      </div>

      {/* Right actions */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <Notifications />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Pesquisa global (Ctrl+K)"
          className="h-10 w-10 text-muted-foreground hover:text-foreground sm:h-9 sm:w-auto sm:gap-2 sm:bg-surface-elevated/75 sm:px-3.5 sm:hover:bg-surface-hover"
        >
          <Search className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline sm:text-[0.8125rem]">Pesquisar</span>
          <kbd className="hidden rounded-md bg-surface/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:inline">
            ⌘K
          </kbd>
        </Button>

        <Button
          type="button"
          size="sm"
          onClick={() => setQuickCreateOpen(true)}
          className="hidden md:inline-flex"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Criar</span>
        </Button>

        <Button
          type="button"
          variant={voiceDictationOpen ? 'teal' : 'ghost'}
          size="icon"
          onClick={toggleVoiceDictation}
          aria-pressed={voiceDictationOpen}
          aria-label="Ditado por voz (Ctrl+U)"
          title="Ditar texto por voz (Ctrl+U)"
          className="h-10 w-10 sm:h-9 sm:w-9"
        >
          <Mic className="h-4 w-4" aria-hidden="true" />
        </Button>

        <Button
          type="button"
          variant={aiDrawerOpen ? 'teal' : 'secondary'}
          size="sm"
          onClick={toggleAiDrawer}
          aria-pressed={aiDrawerOpen}
          aria-label="Alternar painel do Assistente IA"
          className="hidden md:inline-flex"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>IA</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={toggleQuickTheme}
          aria-label={
            currentTheme === 'light'
              ? 'Mudar para tema escuro'
              : 'Mudar para tema claro'
          }
          className="relative h-10 w-10 overflow-hidden sm:h-9 sm:w-9"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={currentTheme === 'light' ? 'moon' : 'sun'}
              initial={{ opacity: 0, rotate: -35, scale: 0.7 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 35, scale: 0.7 }}
              transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
              className="inline-flex items-center justify-center"
            >
              {currentTheme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </motion.span>
          </AnimatePresence>
        </Button>
      </div>
    </header>
  );
}
