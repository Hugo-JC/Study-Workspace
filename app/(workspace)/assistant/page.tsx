'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { MessageSquare, Plus, Trash2 } from 'lucide-react';
import { FormattedDate } from '@/components/shared/FormattedDate';
import { Button } from '@/components/ui/button';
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
  const selectedThreadId =
    manualThreadId ?? threadParam ?? data.threads[0]?.id ?? null;
  const setSelectedThreadId = (id: string | null) => setManualThreadId(id);

  return (
    <div className="grid h-full overflow-hidden md:grid-cols-[260px_1fr]">
      {/* Recent Threads Sidebar — flush, quiet, no bulky outer border */}
      <aside className="flex flex-col border-b border-border/60 bg-surface/40 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-4 py-3.5">
          <h1 className="font-heading text-sm font-semibold text-foreground">
            Conversas
          </h1>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => {
              const created = createThread({
                title: 'Nova conversa',
                contextMode: data.settings.defaultContextMode,
              });
              setSelectedThreadId(created.id);
            }}
            aria-label="Criar nova conversa"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-1">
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
                  className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs transition-colors ${
                    active
                      ? 'bg-surface-elevated text-foreground'
                      : 'text-muted-foreground hover:bg-surface-hover/60 hover:text-foreground'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedThreadId(t.id)}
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
                    className="rounded-lg p-1 opacity-0 transition-opacity group-hover:opacity-100 hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Conversation — flush centered stream */}
      <div className="min-h-0 overflow-hidden">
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
