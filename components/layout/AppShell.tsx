'use client';

import { usePathname } from 'next/navigation';
import { MascotLogo } from '@/components/shared/MascotLogo';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { AssistantPanel } from '@/features/assistant/AssistantPanel';
import { SharedRealtime } from '@/hooks/use-shared-projects';
import { useUIStore } from '@/stores/ui-store';
import { CommandPalette } from './CommandPalette';
import { MobileBottomNav } from './MobileBottomNav';
import { QuickCreateModal } from './QuickCreateModal';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const aiDrawerOpen = useUIStore((s) => s.aiDrawerOpen);
  const setAiDrawerOpen = useUIStore((s) => s.setAiDrawerOpen);

  // On the dedicated /assistant route, avoid showing a duplicate right drawer
  const showDrawer = aiDrawerOpen && pathname !== '/assistant';
  const isAssistantRoute = pathname === '/assistant';

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
      <SharedRealtime />
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar />

        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          <main
            className={
              isAssistantRoute
                ? 'min-w-0 flex-1 overflow-hidden pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-0'
                : 'min-w-0 flex-1 overflow-y-auto px-4 pt-5 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-8 sm:py-7 md:pb-8 lg:px-12'
            }
          >
            {children}
          </main>

          {/* Desktop collapsible AI drawer */}
          {showDrawer && (
            <aside
              aria-label="Painel contextual de IA"
              className="hidden w-[400px] shrink-0 border-l border-border/50 bg-surface/75 backdrop-blur-md lg:block"
            >
              <AssistantPanel
                compact
                onCloseDrawer={() => setAiDrawerOpen(false)}
              />
            </aside>
          )}

          {/* Subtle bottom-right Mascot Companion Trigger (desktop/tablet only; mobile uses BottomNav Lumi) */}
          {!aiDrawerOpen && !isAssistantRoute && (
            <button
              type="button"
              onClick={() => setAiDrawerOpen(true)}
              aria-label="Abrir assistente Lumi"
              title="Perguntar ao Lumi"
              className="surface-float fixed bottom-5 right-16 z-20 hidden h-11 w-11 items-center justify-center rounded-full transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-105 active:scale-95 md:flex"
            >
              <MascotLogo size={32} mood="idle" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile/Tablet AI sheet */}
      <Sheet
        open={showDrawer}
        onOpenChange={(open) => setAiDrawerOpen(open)}
      >
        <SheetContent
          side="right"
          showCloseButton={false}
          className="w-full max-w-[440px] p-0 pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <SheetTitle className="sr-only">Assistente IA</SheetTitle>
          <AssistantPanel
            compact
            onCloseDrawer={() => setAiDrawerOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <MobileBottomNav />
      <CommandPalette />
      <QuickCreateModal />
    </div>
  );
}
