'use client';

import { useEffect, useState } from 'react';
import { Clock, Flame, Pause, Play, Square, Timer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { OptionSelect } from '@/components/ui/option-select';
import { cn } from '@/lib/utils';
import { useWorkspaceStore, type StudyTimerMode } from '@/stores/workspace-store';

const TIMER_MODES: Array<{
  id: StudyTimerMode;
  label: string;
  targetSeconds: number | null;
}> = [
  { id: 'pomodoro', label: 'Pomodoro 25m', targetSeconds: 25 * 60 },
  { id: 'deep_focus', label: 'Foco 50m', targetSeconds: 50 * 60 },
  { id: 'stopwatch', label: 'Livre', targetSeconds: null },
];

export function StudyTimerBar() {
  const data = useWorkspaceStore((s) => s.data);
  const activeTimer = useWorkspaceStore((s) => s.activeTimer);
  const startStudySession = useWorkspaceStore((s) => s.startStudySession);
  const pauseStudySession = useWorkspaceStore((s) => s.pauseStudySession);
  const resumeStudySession = useWorkspaceStore((s) => s.resumeStudySession);
  const finishStudySession = useWorkspaceStore((s) => s.finishStudySession);

  const [selectedNotebookId, setSelectedNotebookId] = useState<string>('');
  const [selectedMode, setSelectedMode] = useState<StudyTimerMode>('pomodoro');
  const [nowMs, setNowMs] = useState<number>(0);
  const [lastSummary, setLastSummary] = useState<string | null>(null);
  const [notifiedTargetSessionId, setNotifiedTargetSessionId] = useState<string | null>(null);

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

  const targetSeconds = activeTimer?.targetSeconds ?? null;
  const remainingSeconds =
    targetSeconds !== null ? Math.max(0, targetSeconds - elapsedSeconds) : null;
  const progressPct =
    targetSeconds && targetSeconds > 0
      ? Math.min(100, Math.round((elapsedSeconds / targetSeconds) * 100))
      : null;

  useEffect(() => {
    if (
      activeTimer &&
      targetSeconds !== null &&
      elapsedSeconds >= targetSeconds &&
      notifiedTargetSessionId !== activeTimer.sessionId
    ) {
      const tid = setTimeout(() => {
        setNotifiedTargetSessionId(activeTimer.sessionId);
        toast.success('Bloco de foco concluído!', {
          description: 'Excelente consistência. Podes terminar a sessão ou continuar em tempo extra.',
        });
      }, 0);
      return () => clearTimeout(tid);
    }
  }, [activeTimer, elapsedSeconds, targetSeconds, notifiedTargetSessionId]);

  const formatTimer = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return hrs > 0
      ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}`
      : `${pad(mins)}:${pad(secs)}`;
  };

  const activeModeLabel =
    TIMER_MODES.find((m) => m.id === activeTimer?.mode)?.label ?? 'Sessão';

  return (
    <div className="surface-card flex flex-col gap-3 rounded-2xl px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-elevated">
            {activeTimer?.mode === 'pomodoro' || activeTimer?.mode === 'deep_focus' ? (
              <Flame className="h-4 w-4 text-accent-teal" aria-hidden="true" />
            ) : (
              <Clock className="h-4 w-4 text-accent-teal" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground">
              {activeTimer ? `${activeModeLabel} em foco` : 'Modo de foco e estudo explícito'}
            </p>
            <p className="text-xs text-muted-foreground">
              {activeTimer
                ? activeTimer.status === 'active'
                  ? remainingSeconds !== null
                    ? `${formatTimer(elapsedSeconds)} decorridos · ${remainingSeconds === 0 ? 'Meta atingida!' : `faltam ${formatTimer(remainingSeconds)}`}`
                    : 'Sessão em curso'
                  : 'Sessão em pausa'
                : lastSummary || 'Escolhe Pomodoro, Foco profundo ou Cronómetro livre.'}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          {!activeTimer ? (
            <>
              <div
                role="group"
                aria-label="Duração da sessão"
                className="flex h-9 items-center rounded-xl bg-surface-elevated/80 p-0.5 text-xs"
              >
                {TIMER_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMode(m.id)}
                    aria-pressed={selectedMode === m.id}
                    className={cn(
                      'flex h-full items-center gap-1 rounded-lg px-2.5 font-medium whitespace-nowrap transition-[background-color,color] duration-150',
                      selectedMode === m.id
                        ? 'bg-surface text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Timer className="h-3 w-3 text-accent-teal" aria-hidden="true" />
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>

              <OptionSelect
                value={selectedNotebookId}
                onChange={(e) => setSelectedNotebookId(e.target.value)}
                aria-label="Caderno da sessão de estudo"
                className="h-10 w-full text-xs sm:h-9 sm:w-auto"
              >
                <option value="">Estudo geral</option>
                {data.notebooks
                  .filter((nb) => !nb.archived_at)
                  .map((nb) => (
                    <option key={nb.id} value={nb.id}>
                      {nb.title}
                    </option>
                  ))}
              </OptionSelect>

              <Button
                type="button"
                size="sm"
                className="h-10 w-full whitespace-nowrap sm:h-9 sm:w-auto"
                onClick={() => {
                  setLastSummary(null);
                  const chosen = TIMER_MODES.find((m) => m.id === selectedMode);
                  startStudySession({
                    notebookId: selectedNotebookId || null,
                    mode: selectedMode,
                    targetSeconds: chosen?.targetSeconds ?? null,
                  });
                }}
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Iniciar</span>
              </Button>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex h-10 items-center rounded-xl bg-surface-elevated px-3.5 font-mono text-sm font-semibold tabular-nums text-foreground sm:h-9">
                {remainingSeconds !== null && remainingSeconds > 0
                  ? formatTimer(remainingSeconds)
                  : formatTimer(elapsedSeconds)}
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
                      `Sessão concluída: ${formatTimer(finished.duration_seconds)} registados no teu progresso.`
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

      {progressPct !== null && activeTimer && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
          <div
            className="h-full rounded-full bg-accent-teal transition-[width] duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}
    </div>
  );
}
