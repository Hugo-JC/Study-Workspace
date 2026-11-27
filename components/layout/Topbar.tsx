'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Menu,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

export function Topbar() {
  const pathname = usePathname();
  const setMobileNavOpen = useUIStore((s) => s.setMobileNavOpen);
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const setQuickCreateOpen = useUIStore((s) => s.setQuickCreateOpen);
  const aiDrawerOpen = useUIStore((s) => s.aiDrawerOpen);
  const toggleAiDrawer = useUIStore((s) => s.toggleAiDrawer);

  const data = useWorkspaceStore((s) => s.data);
  const setTheme = useWorkspaceStore((s) => s.setTheme);
  const currentTheme = data.settings.theme;

  const breadcrumb = (() => {
    if (pathname === '/home') return [{ label: 'Início', href: '/home' }];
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
    setTheme(currentTheme === 'light' ? 'dark' : 'light');
  };

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border/80 bg-background/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      {/* Left: Mobile trigger + Breadcrumbs */}
      <div className="flex min-w-0 items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Abrir navegação"
          className="md:hidden"
        >
          <Menu className="h-4 w-4" />
        </Button>

        <nav aria-label="Localização atual" className="flex min-w-0 items-center gap-2 text-sm">
          {breadcrumb.map((item, idx) => (
            <span key={item.href} className="flex min-w-0 items-center gap-2">
              {idx > 0 && (
                <span className="text-muted-foreground/50" aria-hidden="true">
                  /
                </span>
              )}
              <Link
                href={item.href}
                className={`truncate whitespace-nowrap transition-colors ${
                  idx === breadcrumb.length - 1
                    ? 'font-heading font-semibold text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {item.label}
              </Link>
            </span>
          ))}
        </nav>
      </div>

      {/* Right actions */}
      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Pesquisa global (Ctrl+K)"
          className="text-muted-foreground hover:text-foreground"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Pesquisar</span>
          <kbd className="hidden rounded-md bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:inline">
            ⌘K
          </kbd>
        </Button>

        <Button
          type="button"
          size="sm"
          onClick={() => setQuickCreateOpen(true)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Criar</span>
        </Button>

        <Button
          type="button"
          variant={aiDrawerOpen ? 'teal' : 'outline'}
          size="sm"
          onClick={toggleAiDrawer}
          aria-pressed={aiDrawerOpen}
          aria-label="Alternar painel do Assistente IA"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">IA</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={toggleQuickTheme}
          aria-label={
            currentTheme === 'light'
              ? 'Mudar para tema escuro'
              : 'Mudar para tema claro'
          }
        >
          {currentTheme === 'light' ? (
            <Moon className="h-4 w-4" />
          ) : (
            <Sun className="h-4 w-4" />
          )}
        </Button>
      </div>
    </header>
  );
}
