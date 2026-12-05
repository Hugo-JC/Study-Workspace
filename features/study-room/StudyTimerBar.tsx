'use client';

import { useEffect, useState } from 'react';
import { Clock, Pause, Play, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { OptionSelect } from '@/components/ui/option-select';

export function StudyTimerBar() {
  const data = useWorkspaceStore((s) => s.data);
  const activeTimer = useWorkspaceStore((s) => s.activeTimer);
  const startStudySession = useWorkspaceStore((s) => s.startStudySession);
  const pauseStudySession = useWorkspaceStore((s) => s.pauseStudySession);
  const resumeStudySession = useWorkspaceStore((s) => s.resumeStudySession);
  const finishStudySession = useWorkspaceStore((s) => s.finishStudySession);

  const [selectedNotebookId, setSelectedNotebookId] = useState<string>('');
  const [nowMs, setNowMs] = useState<number>(0);
  const [lastSummary, setLastSummary] = useState<string | null>(null);

  useEffect(() => {
    if (!activeTimer || activeTimer.status !== 'active') return;
    const initTimer = setTimeout(() => setNowMs(Date.now()), 0);
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(id);
    };
  }, [activeTimer]);

  const elapsedSeconds = (() => {
    if (!activeTimer) return 0;
    if (activeTimer.status === 'paused') return activeTimer.accumulatedSeconds;
    const referenceMs = nowMs || activeTimer.startedAtMs;
    return (
      activeTimer.accumulatedSeconds +
      Math.max(0, Math.floor((referenceMs - activeTimer.startedAtMs) / 1000))
    );
  })();

  const formatTimer = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return hrs > 0
      ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}`
      : `${pad(mins)}:${pad(secs)}`;
  };

  return (
    <div className="surface-card flex flex-col gap-3 rounded-2xl px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-elevated">
          <Clock className="h-4 w-4 text-accent-teal" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-foreground">
            Sessão de estudo explícita
          </p>
          <p className="text-xs text-muted-foreground">
            {activeTimer
              ? activeTimer.status === 'active'
                ? 'Sessão em curso'
                : 'Sessão em pausa'
              : lastSummary || 'O tempo só é registado quando inicias uma sessão.'}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {!activeTimer ? (
          <>
            <OptionSelect
              value={selectedNotebookId}
              onChange={(e) => setSelectedNotebookId(e.target.value)}
              aria-label="Caderno da sessão de estudo"
              className="h-11 w-full rounded-xl border border-input bg-surface-elevated/60 px-3 text-xs text-foreground focus:outline-none sm:h-9 sm:w-auto"
            >
              <option value="">Estudo geral</option>
              {data.notebooks.map((nb) => (
                <option key={nb.id} value={nb.id}>
                  {nb.title}
                </option>
              ))}
            </OptionSelect>
            <Button
              type="button"
              size="sm"
              className="h-11 w-full whitespace-nowrap sm:h-9 sm:w-auto"
              onClick={() => {
                setLastSummary(null);
                startStudySession({
                  notebookId: selectedNotebookId || null,
                });
              }}
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Iniciar sessão</span>
            </Button>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-10 items-center rounded-xl bg-surface-elevated px-3.5 font-mono text-sm font-semibold tabular-nums text-foreground sm:h-9">
              {formatTimer(elapsedSeconds)}
            </span>
            {activeTimer.status === 'active' ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 flex-1 whitespace-nowrap sm:h-9 sm:flex-initial"
                onClick={pauseStudySession}
              >
                <Pause className="h-3.5 w-3.5" />
                <span>Pausar</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 flex-1 whitespace-nowrap sm:h-9 sm:flex-initial"
                onClick={resumeStudySession}
              >
                <Play className="h-3.5 w-3.5" />
                <span>Retomar</span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              className="h-10 flex-1 whitespace-nowrap sm:h-9 sm:flex-initial"
              onClick={() => {
                const finished = finishStudySession();
                if (finished) {
                  setLastSummary(
                    `Sessão concluída: ${formatTimer(finished.duration_seconds)} registados.`
                  );
                }
              }}
            >
              <Square className="h-3.5 w-3.5" />
              <span>Terminar</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
