'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, GraduationCap, Home, Plus, Sparkles } from 'lucide-react';
import { useVirtualKeyboardState } from '@/hooks/use-mobile';
import { useUIStore } from '@/stores/ui-store';

export function MobileBottomNav() {
  const pathname = usePathname();
  const { open: keyboardOpen } = useVirtualKeyboardState();
  const setQuickCreateOpen = useUIStore((s) => s.setQuickCreateOpen);
  const aiDrawerOpen = useUIStore((s) => s.aiDrawerOpen);
  const toggleAiDrawer = useUIStore((s) => s.toggleAiDrawer);

  if (keyboardOpen) return null;

  const isHome = pathname === '/home';
  const isNotebooks =
    pathname.startsWith('/notebooks') || pathname.startsWith('/pages');
  const isStudy = pathname.startsWith('/study') || pathname === '/progress';
  const isAssistant = pathname === '/assistant' || aiDrawerOpen;

  return (
    <nav
      aria-label="Navegação rápida móvel"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid h-[58px] grid-cols-5 items-center px-1">
        <Link
          href="/home"
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors ${
            isHome
              ? 'text-accent-teal font-semibold'
              : 'text-muted-foreground active:bg-surface-hover'
          }`}
        >
          <Home className="h-[19px] w-[19px]" aria-hidden="true" />
          <span className="text-[10px] leading-none tracking-tight">Início</span>
        </Link>

        <Link
          href="/notebooks"
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors ${
            isNotebooks
              ? 'text-accent-teal font-semibold'
              : 'text-muted-foreground active:bg-surface-hover'
          }`}
        >
          <BookOpen className="h-[19px] w-[19px]" aria-hidden="true" />
          <span className="text-[10px] leading-none tracking-tight">
            Cadernos
          </span>
        </Link>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => setQuickCreateOpen(true)}
            aria-label="Criar caderno, página ou deck"
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm transition-transform active:scale-95"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <Link
          href="/study"
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors ${
            isStudy
              ? 'text-accent-teal font-semibold'
              : 'text-muted-foreground active:bg-surface-hover'
          }`}
        >
          <GraduationCap className="h-[19px] w-[19px]" aria-hidden="true" />
          <span className="text-[10px] leading-none tracking-tight">Estudo</span>
        </Link>

        {pathname === '/assistant' ? (
          <Link
            href="/assistant"
            className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-accent-teal font-semibold"
          >
            <Sparkles className="h-[19px] w-[19px]" aria-hidden="true" />
            <span className="text-[10px] leading-none tracking-tight">Lumi</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={toggleAiDrawer}
            aria-pressed={aiDrawerOpen}
            aria-label="Abrir assistente Lumi"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors ${
              isAssistant
                ? 'text-accent-teal font-semibold'
                : 'text-muted-foreground active:bg-surface-hover'
            }`}
          >
            <Sparkles className="h-[19px] w-[19px]" aria-hidden="true" />
            <span className="text-[10px] leading-none tracking-tight">Lumi</span>
          </button>
        )}
      </div>
    </nav>
  );
}
