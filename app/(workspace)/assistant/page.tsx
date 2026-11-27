'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { History, MessageSquare, Plus, Trash2 } from 'lucide-react';
import { FormattedDate } from '@/components/shared/FormattedDate';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { AssistantPanel } from '@/features/assistant/AssistantPanel';
import { useWorkspaceStore } from '@/stores/workspace-store';

function AssistantPageInner() {
  const searchParams = useSearchParams();
  const threadParam = searchParams.get('thread');
  const queryParam = searchParams.get('q');

  const data = useWorkspaceStore((s) => s.data);
  const createThread = useWorkspaceStore((s) => s.createThread);
  const deleteThread = useWorkspaceStore((s) => s.deleteThread);

  const [manualThreadId, setManualThreadId] = useState<string | null>(null);
  const [mobileThreadsOpen, setMobileThreadsOpen] = useState(false);

  const selectedThreadId =
    manualThreadId ?? threadParam ?? data.threads[0]?.id ?? null;
  const setSelectedThreadId = (id: string | null) => setManualThreadId(id);

  const handleNewThread = () => {
    const created = createThread({
      title: 'Nova conversa',
      contextMode: data.settings.defaultContextMode,
    });
    setSelectedThreadId(created.id);
    setMobileThreadsOpen(false);
  };

  const renderThreadList = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 py-3.5">
        <h1 className="font-heading text-sm font-semibold text-foreground">
          Conversas ({data.threads.length})
        </h1>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={handleNewThread}
          aria-label="Criar nova conversa"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-1">
        {data.threads.length === 0 ? (
          <p className="px-3 py-8 text-center text-xs text-muted-foreground">
            Sem conversas anteriores.
          </p>
        ) : (
          data.threads.map((t) => {
            const active = t.id === selectedThreadId;
            return (
              <div
                key={t.id}
                className={`group flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition-colors ${
                  active
                    ? 'bg-surface-elevated text-foreground'
                    : 'text-muted-foreground hover:bg-surface-hover/60 hover:text-foreground'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedThreadId(t.id);
                    setMobileThreadsOpen(false);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate font-medium">{t.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      <FormattedDate date={t.updated_at} pattern="d MMM" />
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteThread(t.id);
                    if (selectedThreadId === t.id) {
                      setSelectedThreadId(null);
                    }
                  }}
                  aria-label={`Eliminar conversa ${t.title}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground opacity-100 transition-opacity hover:text-danger md:opacity-0 md:group-hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-full flex-col overflow-hidden md:grid md:grid-cols-[260px_1fr]">
      {/* Mobile Compact Thread Bar (keeps full height free for the chat stream) */}
      <div className="flex shrink-0 items-center justify-between border-b border-border/60 bg-surface/50 px-3 py-2 md:hidden">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setMobileThreadsOpen(true)}
          className="h-9 gap-1.5"
        >
          <History className="h-3.5 w-3.5 text-accent-teal" aria-hidden="true" />
          <span>Conversas ({data.threads.length})</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleNewThread}
          className="h-9 gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Nova conversa</span>
        </Button>
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col border-r border-border/60 bg-surface/40 overflow-hidden">
        {renderThreadList()}
      </aside>

      {/* Mobile Threads Drawer */}
      <Sheet open={mobileThreadsOpen} onOpenChange={setMobileThreadsOpen}>
        <SheetContent
          side="left"
          className="w-[86vw] max-w-[320px] p-0 pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          <SheetTitle className="sr-only">Histórico de conversas</SheetTitle>
          {renderThreadList()}
        </SheetContent>
      </Sheet>

      {/* Main Conversation — full-height flush stream */}
      <div className="min-h-0 flex-1 overflow-hidden">
        <AssistantPanel
          threadId={selectedThreadId}
          initialPrompt={queryParam}
          onSelectThread={(id) => setSelectedThreadId(id)}
        />
      </div>
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-muted-foreground">
          A carregar assistente...
        </div>
      }
    >
      <AssistantPageInner />
    </Suspense>
  );
}
