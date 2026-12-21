'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  FileText,
  Flame,
  GraduationCap,
  Layers,
  Library,
  Pin,
  Play,
  Plus,
  Send,
  Sparkles,
  Square,
  StickyNote,
  Target,
} from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { isNotebookLockedForSession } from '@/components/notebooks/NotebookLockDialogs';
import { FormattedDate, useIsClient } from '@/components/shared/FormattedDate';
import { MascotLogo, NotebookIconBadge } from '@/components/shared/MascotLogo';
import { LearningStatusLabel } from '@/components/shared/StatusHelpers';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OptionSelect } from '@/components/ui/option-select';
import { getCoverGradient } from '@/lib/customization/presets';
import { SEED_ANCHOR_MS } from '@/lib/data/seed';
import { computeStudyMetrics } from '@/lib/progress/metrics';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { ContextMode } from '@/types/workspace';

export default function HomePage() {
  const router = useRouter();
  const data = useWorkspaceStore((s) => s.data);
  const activeTimer = useWorkspaceStore((s) => s.activeTimer);
  const startStudySession = useWorkspaceStore((s) => s.startStudySession);
  const finishStudySession = useWorkspaceStore((s) => s.finishStudySession);
  const createThread = useWorkspaceStore((s) => s.createThread);
  const createQuickNote = useWorkspaceStore((s) => s.createQuickNote);
  const setQuickCreateOpen = useUIStore((s) => s.setQuickCreateOpen);
  const setAiDrawerOpen = useUIStore((s) => s.setAiDrawerOpen);
  const setActiveContext = useUIStore((s) => s.setActiveContext);
  const unlockedNotebookIds = useUIStore((s) => s.unlockedNotebookIds);

  const [aiQuestion, setAiQuestion] = useState('');
  const [aiMode, setAiMode] = useState<ContextMode>('notebook');
  const [quickJotTitle, setQuickJotTitle] = useState('');
  const [nowMs, setNowMs] = useState<number>(0);

  const isClient = useIsClient();
  const now = useMemo(
    () => (isClient ? new Date() : new Date(SEED_ANCHOR_MS)),
    [isClient]
  );
  const metrics = useMemo(
    () => computeStudyMetrics(data, now, { utc: !isClient }),
    [data, now, isClient]
  );

  useEffect(() => {
    if (!activeTimer || activeTimer.status !== 'active') return;
    const t = setTimeout(() => setNowMs(Date.now()), 0);
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearTimeout(t);
      clearInterval(id);
    };
  }, [activeTimer]);

  const greeting = (() => {
    const hour = isClient ? now.getHours() : now.getUTCHours();
    if (hour < 12) return 'Bom dia';
    if (hour < 19) return 'Boa tarde';
    return 'Boa noite';
  })();

  const quickNotes = useMemo(() => data.quickNotes ?? [], [data.quickNotes]);

  const isCompletelyClean =
    data.notebooks.length === 0 &&
    quickNotes.length === 0 &&
    data.sources.length === 0 &&
    data.decks.length === 0 &&
    data.quizzes.length === 0;

  const continuePage = useMemo(() => {
    const isUnlocked = (notebookId: string) => {
      const nb = data.notebooks.find((n) => n.id === notebookId);
      return !isNotebookLockedForSession(nb, unlockedNotebookIds);
    };
    if (data.lastVisitedPageId) {
      const found = data.pages.find(
        (p) => p.id === data.lastVisitedPageId && isUnlocked(p.notebook_id)
      );
      if (found) return found;
    }
    return [...data.pages]
      .filter((p) => isUnlocked(p.notebook_id))
      .sort(
        (a, b) =>
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      )[0];
  }, [data.pages, data.notebooks, data.lastVisitedPageId, unlockedNotebookIds]);

  const continueNotebook = continuePage
    ? data.notebooks.find((n) => n.id === continuePage.notebook_id)
    : null;

  const activeReadingSource = useMemo(() => {
    const ready = data.sources.filter(
      (s) => s.processing_status === 'ready' && s.extracted_text
    );
    if (ready.length === 0) return null;
    return [...ready].sort((a, b) => {
      const aTime = new Date(a.last_read_at || a.updated_at).getTime();
      const bTime = new Date(b.last_read_at || b.updated_at).getTime();
      return bTime - aTime;
    })[0];
  }, [data.sources]);

  const topNotebooks = useMemo(
    () =>
      data.notebooks
        .filter((n) => !n.archived_at)
        .sort(
          (a, b) =>
            Number(b.is_favorite) - Number(a.is_favorite) ||
            new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
        )
        .slice(0, 6),
    [data.notebooks]
  );

  const pinnedOrRecentNotes = useMemo(
    () =>
      [...quickNotes]
        .sort(
          (a, b) =>
            Number(b.pinned) - Number(a.pinned) ||
            new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
        )
        .slice(0, 4),
    [quickNotes]
  );

  const timerElapsedSec = (() => {
    if (!activeTimer) return 0;
    if (activeTimer.status === 'paused') return activeTimer.accumulatedSeconds;
    const ref = nowMs || activeTimer.startedAtMs;
    return (
      activeTimer.accumulatedSeconds +
      Math.max(0, Math.floor((ref - activeTimer.startedAtMs) / 1000))
    );
  })();

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const handleQuickJot = (e: React.FormEvent) => {
    e.preventDefault();
    const val = quickJotTitle.trim();
    if (!val) return;
    const created = createQuickNote({ title: val });
    setQuickJotTitle('');
    toast.success('Nota rápida criada', {
      action: {
        label: 'Editar',
        onClick: () => router.push(`/notes?id=${created.id}`),
      },
    });
  };

  const handleAskAi = (e: React.FormEvent) => {
    e.preventDefault();
    const q = aiQuestion.trim();
    if (!q) return;
    const thread = createThread({
      title: q.slice(0, 48),
      contextMode: aiMode,
      contextRefs:
        aiMode === 'notebook' && topNotebooks[0]
          ? { notebookId: topNotebooks[0].id }
          : aiMode === 'page' && continuePage
            ? { pageId: continuePage.id }
            : {},
    });
    setActiveContext({
      mode: aiMode,
      notebookId: topNotebooks[0]?.id ?? null,
      pageId: continuePage?.id ?? null,
    });
    setAiQuestion('');
    router.push(`/assistant?thread=${thread.id}&q=${encodeURIComponent(q)}`);
  };

  // Ultra-clean blank canvas for brand-new / unpopulated workspaces
  if (isCompletelyClean) {
    return (
      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto flex min-h-[calc(100dvh-11rem)] max-w-xl flex-col items-center justify-center px-4 text-center"
      >
        <Button
          type="button"
          size="lg"
          onClick={() => setQuickCreateOpen(true, 'notebook')}
          className="h-12 px-7 text-[15px] font-semibold shadow-sm"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Novo caderno</span>
        </Button>
      </motion.div>
    );
  }

  const miniHeatmap = metrics.heatmapDays.slice(-28);

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="mx-auto max-w-5xl space-y-6 pb-8 sm:space-y-8"
    >
      {/* Header */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <MascotLogo size={42} mood="study" className="shrink-0 sm:h-12 sm:w-12" />
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-medium capitalize text-muted-foreground">
              <FormattedDate date={now} pattern="EEEE, d 'de' MMMM" />
            </p>
            <h1 className="truncate font-heading text-xl font-bold tracking-tight text-foreground sm:text-3xl">
              {greeting}, {data.profile.display_name}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setQuickCreateOpen(true, 'note')}
            className="hidden sm:inline-flex"
          >
            <StickyNote className="h-3.5 w-3.5 text-accent-teal" aria-hidden="true" />
            <span>Nova nota</span>
          </Button>
          <Button
            type="button"
            onClick={() => setQuickCreateOpen(true, 'notebook')}
            className="hidden sm:inline-flex"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Novo caderno</span>
          </Button>
        </div>
      </div>

      {/* Real-Data Telemetry & Focus Strip */}
      <section
        aria-label="Resumo diário e foco"
        className="grid gap-4 sm:grid-cols-3"
      >
        {/* Daily Review Goal */}
        <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Target className="h-3.5 w-3.5 text-accent-teal" aria-hidden="true" />
              Meta diária
            </span>
            <span className="font-mono font-semibold tabular-nums text-foreground">
              {metrics.todayReviewsCount}/{data.settings.dailyReviewGoal}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
            <div
              className="h-full rounded-full bg-accent-teal transition-[width] duration-300"
              style={{ width: `${metrics.dailyGoalProgressPct}%` }}
            />
          </div>
          <p className="text-[11px] tabular-nums text-muted-foreground">
            {metrics.dailyGoalProgressPct >= 100
              ? 'Meta de revisões de hoje concluída!'
              : `${metrics.dueCardsCount} cartões pendentes hoje`}
          </p>
        </div>

        {/* Real Streak */}
        <div className="surface-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Flame className="h-3.5 w-3.5 text-accent-teal" aria-hidden="true" />
              Consistência real
            </span>
            <Link href="/progress" className="text-[11px] text-accent-teal hover:underline">
              Ver mapa
            </Link>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <p className="font-heading text-2xl font-bold tabular-nums text-foreground">
              {metrics.currentStreakDays}{' '}
              <span className="text-sm font-medium text-muted-foreground">
                {metrics.currentStreakDays === 1 ? 'dia seguido' : 'dias seguidos'}
              </span>
            </p>
            <span className="text-[11px] tabular-nums text-muted-foreground">
              Melhor: {metrics.bestStreakDays}d
            </span>
          </div>
        </div>

        {/* Live Focus / Pomodoro Launcher */}
        <div className="surface-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-medium">Bloco de foco</span>
            <span className="tabular-nums">{metrics.weeklyMinutes}m esta semana</span>
          </div>
          {activeTimer ? (
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="font-mono text-xl font-bold tabular-nums text-accent-teal">
                {activeTimer.targetSeconds
                  ? formatTimer(Math.max(0, activeTimer.targetSeconds - timerElapsedSec))
                  : formatTimer(timerElapsedSec)}
              </span>
              <Button
                type="button"
                size="xs"
                onClick={() => {
                  const finished = finishStudySession();
                  if (finished) {
                    toast.success(`Sessão guardada: ${Math.max(1, Math.round(finished.duration_seconds / 60))} min`);
                  }
                }}
              >
                <Square className="h-3 w-3" />
                <span>Terminar</span>
              </Button>
            </div>
          ) : (
            <div className="mt-2 flex items-center gap-2">
              <Button
                type="button"
                size="xs"
                variant="secondary"
                className="flex-1"
                onClick={() =>
                  startStudySession({
                    notebookId: topNotebooks[0]?.id ?? null,
                    mode: 'pomodoro',
                    targetSeconds: 25 * 60,
                  })
                }
              >
                <Play className="h-3 w-3 text-accent-teal" />
                <span>Pomodoro 25m</span>
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() =>
                  startStudySession({
                    notebookId: topNotebooks[0]?.id ?? null,
                    mode: 'deep_focus',
                    targetSeconds: 50 * 60,
                  })
                }
              >
                50m
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Notebooks Section */}
      {topNotebooks.length > 0 && (
        <section aria-label="Os teus cadernos" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-semibold tracking-tight text-foreground">
              Os teus cadernos
            </h2>
            <Link
              href="/notebooks"
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Ver todos
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {topNotebooks.map((nb) => {
              const pageCount = data.pages.filter(
                (p) => p.notebook_id === nb.id
              ).length;
              const sourceCount = data.sources.filter((s) =>
                s.notebook_ids.includes(nb.id)
              ).length;
              const coverGrad = getCoverGradient(nb.cover);
              return (
                <Link
                  key={nb.id}
                  href={`/notebooks/${nb.id}`}
                  className="surface-card card-interactive group flex min-w-0 flex-col overflow-hidden rounded-2xl hover:shadow-[var(--shadow-float)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="h-20 w-full shrink-0 overflow-hidden">
                    <div
                      className="h-full w-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                      style={{
                        background:
                          coverGrad ||
                          `linear-gradient(135deg, ${nb.color}33 0%, ${nb.color}0d 100%)`,
                      }}
                    />
                  </div>
                  <div className="flex flex-1 flex-col px-5 pb-5">
                    <div className="-mt-6 self-start rounded-2xl bg-surface p-1.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-0.5">
                      <NotebookIconBadge
                        icon={nb.icon}
                        color={nb.color}
                        size="lg"
                      />
                    </div>

                    <div className="mt-3 flex flex-1 flex-col gap-1.5">
                      <h3 className="truncate font-heading text-base font-semibold tracking-tight text-foreground transition-colors group-hover:text-accent-teal">
                        {nb.title}
                      </h3>
                      <p className="line-clamp-2 min-h-10 text-sm leading-5 text-muted-foreground">
                        {nb.description || 'Sem descrição'}
                      </p>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-xs text-muted-foreground">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <FileText className="size-3.5" aria-hidden="true" />
                          {pageCount} {pageCount === 1 ? 'página' : 'páginas'}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Library className="size-3.5" aria-hidden="true" />
                          {sourceCount} {sourceCount === 1 ? 'fonte' : 'fontes'}
                        </span>
                      </div>
                      <span className="tabular-nums">
                        <FormattedDate date={nb.updated_at} pattern="d MMM" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Row 2: Continue Studying / Reading + FSRS & Mini GitHub Activity */}
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
        <section
          aria-label="Continuar a aprender"
          className="surface-card flex flex-col justify-between rounded-2xl p-5 sm:p-7 lg:col-span-2 space-y-5"
        >
          {continuePage ? (
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Continuar no caderno
              </p>
              <h2 className="mt-2 font-heading text-xl font-semibold tracking-tight text-foreground">
                {continuePage.title}
              </h2>
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>{continueNotebook?.title || 'Caderno'}</span>
                <span aria-hidden="true">·</span>
                <LearningStatusLabel status={continuePage.learning_status} />
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  <FormattedDate
                    date={continuePage.updated_at}
                    pattern="d 'de' MMM, HH:mm"
                  />
                </span>
              </div>
              {continuePage.content_text && (
                <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                  {continuePage.content_text
                    .replace(/\n{2,}/g, ' — ')
                    .replace(/\n/g, ' · ')}
                </p>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  href={`/pages/${continuePage.id}`}
                  className="group inline-flex h-9 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-[background-color,transform] duration-150 ease-out hover:bg-primary-hover active:scale-[0.98]"
                >
                  <span>Retomar página</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
                {continueNotebook && (
                  <Link
                    href={`/notebooks/${continueNotebook.id}`}
                    className="inline-flex h-9 items-center rounded-xl bg-surface-elevated px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover"
                  >
                    Abrir caderno
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Páginas</p>
              <h2 className="font-heading text-lg font-semibold text-foreground">
                Pronto para o próximo resumo
              </h2>
              <p className="text-sm text-muted-foreground">
                Abre um caderno para criar páginas detalhadas ou usa as Notas rápidas abaixo para apontamentos de uma só página.
              </p>
            </div>
          )}

          {activeReadingSource && (
            <div className="border-t border-border/60 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
                  <BookOpen className="h-3.5 w-3.5 text-accent-teal" />
                  Leitura na Biblioteca: <strong className="text-foreground">{activeReadingSource.title}</strong>
                </span>
                <span className="font-mono font-semibold tabular-nums text-accent-teal">
                  {activeReadingSource.reading_progress ?? 0}%
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                <div
                  className="h-full rounded-full bg-accent-teal"
                  style={{ width: `${activeReadingSource.reading_progress ?? 0}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-muted-foreground">
                  {activeReadingSource.bookmarked_excerpt
                    ? `Marcador: "${activeReadingSource.bookmarked_excerpt}"`
                    : 'Abre no modo leitura para guardar citações e flashcards.'}
                </span>
                <Link
                  href={`/library/${activeReadingSource.id}`}
                  className="shrink-0 font-medium text-accent-teal hover:underline"
                >
                  Continuar leitura
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* FSRS Due + Mini GitHub Activity */}
        <section
          aria-label="Revisão FSRS e atividade"
          className="surface-card flex flex-col justify-between rounded-2xl p-5 sm:p-7 space-y-5"
        >
          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">
                Revisão FSRS
              </p>
              <Layers className="h-4 w-4 text-accent-teal" aria-hidden="true" />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between">
              <p className="font-heading text-4xl font-bold tracking-tight tabular-nums text-foreground">
                {metrics.dueCardsCount}
              </p>
              {metrics.retentionRatePct !== null && (
                <span className="text-xs font-medium tabular-nums text-accent-teal">
                  {metrics.retentionRatePct}% retenção
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {metrics.dueCardsCount === 1
                ? 'cartão pendente para hoje'
                : 'cartões pendentes para hoje'}
            </p>

            {/* 28-day mini GitHub squares */}
            <div className="mt-4 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Atividade (28d)</span>
                <Link href="/progress" className="text-accent-teal hover:underline">
                  Detalhes
                </Link>
              </div>
              <div className="grid grid-cols-14 gap-1">
                {miniHeatmap.map((day) => {
                  const tone =
                    day.count === 0
                      ? 'bg-surface-elevated'
                      : day.count <= 2
                        ? 'bg-accent-teal/35'
                        : day.count <= 5
                          ? 'bg-accent-teal/65'
                          : 'bg-accent-teal';
                  return (
                    <span
                      key={day.dateKey}
                      title={`${day.label}: ${day.count} evento(s)`}
                      className={cn('aspect-square rounded-[3px]', tone)}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          <Link
            href={
              data.decks[0]
                ? `/study/flashcards/${data.decks[0].id}`
                : '/study'
            }
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-surface-elevated px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover"
          >
            <GraduationCap className="h-4 w-4 text-accent-teal" aria-hidden="true" />
            <span>
              {metrics.dueCardsCount > 0 ? 'Iniciar revisão' : 'Sala de Estudo'}
            </span>
          </Link>
        </section>
      </div>

      {/* Bottom Row: Standalone Quick Notes ("Notas") + Quick Contextual Question */}
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
        <section
          aria-label="Notas rápidas"
          className="surface-card rounded-2xl p-5 sm:p-7 lg:col-span-2 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <StickyNote className="h-4 w-4 text-accent-teal" aria-hidden="true" />
              <h2 className="font-heading text-base font-semibold text-foreground">
                Notas rápidas
              </h2>
            </div>
            <Link
              href="/notes"
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Ver todas ({quickNotes.length})
            </Link>
          </div>

          {/* Instant 1-line quick jot composer */}
          <form onSubmit={handleQuickJot} className="flex items-center gap-2">
            <Input
              type="text"
              value={quickJotTitle}
              onChange={(e) => setQuickJotTitle(e.target.value)}
              placeholder="Anotar ideia rápida em bloco de 1 página..."
              aria-label="Criar nota rápida"
              className="h-9 text-xs"
            />
            <Button type="submit" size="sm" variant="secondary" disabled={!quickJotTitle.trim()}>
              <Plus className="h-3.5 w-3.5" />
              <span>Guardar</span>
            </Button>
          </form>

          {pinnedOrRecentNotes.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Escreve acima para criar uma nota rápida independente de cadernos.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {pinnedOrRecentNotes.map((note) => (
                <Link
                  key={note.id}
                  href={`/notes?id=${note.id}`}
                  className="rounded-xl bg-surface-elevated/60 p-3.5 transition-colors hover:bg-surface-hover"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium text-foreground">
                      {note.title}
                    </p>
                    {note.pinned && (
                      <Pin className="h-3 w-3 shrink-0 text-accent-teal" aria-hidden="true" />
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {note.content_text.trim() || 'Nota em branco…'}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section
          aria-label="Pergunta rápida"
          className="surface-card flex flex-col justify-between rounded-2xl p-5 sm:p-7 space-y-4"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent-teal" aria-hidden="true" />
                <h2 className="font-heading text-base font-semibold text-foreground">
                  Perguntar aos cadernos
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAiDrawerOpen(true)}
                className="text-xs font-medium text-accent-teal hover:underline"
              >
                Abrir painel
              </button>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Consulta notas ou pede resumos sem sair do foco de estudo.
            </p>
          </div>

          <form onSubmit={handleAskAi} className="space-y-3">
            <Input
              id="home-quick-question"
              type="text"
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              placeholder="Ex.: Resume os pontos-chave..."
              aria-label="Pergunta rápida para o assistente de IA"
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <OptionSelect
                value={aiMode}
                onChange={(e) => setAiMode(e.target.value as ContextMode)}
                aria-label="Contexto da pergunta"
                className="h-10 sm:h-9 text-xs"
              >
                <option value="notebook">Último caderno</option>
                <option value="page">Última página</option>
                <option value="general">Modo Geral</option>
              </OptionSelect>
              <Button
                type="submit"
                size="sm"
                disabled={!aiQuestion.trim()}
                className="h-10 sm:h-9"
              >
                <span>Perguntar</span>
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </form>
        </section>
      </div>
    </motion.div>
  );
}
