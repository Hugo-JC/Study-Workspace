'use client';

import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookOpen, Flame, Layers, StickyNote } from 'lucide-react';
import { FormattedDate, useIsClient } from '@/components/shared/FormattedDate';
import { SEED_ANCHOR_MS } from '@/lib/data/seed';
import { computeStudyMetrics, type HeatmapDay } from '@/lib/progress/metrics';
import { cn } from '@/lib/utils';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { ActivityEventType } from '@/types/workspace';

const EVENT_LABELS: Record<ActivityEventType, string> = {
  page_created: 'Página criada',
  page_updated: 'Página atualizada',
  page_status_changed: 'Estado de aprendizagem alterado',
  note_created: 'Nota rápida criada',
  note_updated: 'Nota rápida atualizada',
  source_uploaded: 'Fonte importada',
  source_read: 'Progresso de leitura atualizado',
  flashcard_reviewed: 'Flashcard revisto',
  quiz_completed: 'Quiz concluído',
  study_session_completed: 'Sessão de estudo concluída',
};

const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export default function ProgressPage() {
  const data = useWorkspaceStore((s) => s.data);
  const mounted = useIsClient();
  const now = useMemo(
    () => (mounted ? new Date() : new Date(SEED_ANCHOR_MS)),
    [mounted]
  );

  const metrics = useMemo(
    () => computeStudyMetrics(data, now, { utc: !mounted }),
    [data, now, mounted]
  );

  const [selectedDay, setSelectedDay] = useState<HeatmapDay | null>(null);

  // Arrange 84 days into GitHub-style week columns (7 rows per column, Sun -> Sat)
  const heatmapColumns = useMemo(() => {
    const days = metrics.heatmapDays;
    if (days.length === 0) return [];
    const cols: Array<Array<HeatmapDay | null>> = [];
    let currentCol: Array<HeatmapDay | null> = Array(7).fill(null);

    days.forEach((day, idx) => {
      const wd = day.weekday;
      if (idx === 0 && wd > 0) {
        for (let pad = 0; pad < wd; pad++) currentCol[pad] = null;
      }
      currentCol[wd] = day;
      if (wd === 6 || idx === days.length - 1) {
        cols.push(currentCol);
        currentCol = Array(7).fill(null);
      }
    });
    return cols;
  }, [metrics.heatmapDays]);

  const activeDay = selectedDay ?? metrics.heatmapDays[metrics.heatmapDays.length - 1] ?? null;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10 sm:space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Progresso
          </h1>
          <p className="text-sm text-muted-foreground">
            Indicadores calculados em tempo real a partir das tuas sessões, revisões FSRS, leituras e notas.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <Flame className="h-4 w-4 text-accent-teal" aria-hidden="true" />
            <span className="tabular-nums">{metrics.currentStreakDays} dias seguidos</span>
          </span>
          <span className="text-muted-foreground tabular-nums">
            Melhor sequência: {metrics.bestStreakDays}d
          </span>
        </div>
      </div>

      {/* Top Metrics Strip */}
      <dl className="surface-card grid grid-cols-2 overflow-hidden rounded-2xl lg:grid-cols-4">
        <div className="border-r border-b border-border/70 p-4 sm:p-6 lg:border-b-0">
          <dt className="text-xs font-medium text-muted-foreground">
            Tempo semanal
          </dt>
          <dd className="mt-2 font-heading text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
            {metrics.weeklyMinutes} min
          </dd>
          <p className="mt-1 text-xs tabular-nums text-muted-foreground">
            {data.studySessions.filter((s) => s.status === 'completed').length} sessões totais
          </p>
        </div>
        <div className="border-b border-border/70 p-4 sm:p-6 lg:border-r lg:border-b-0">
          <dt className="text-xs font-medium text-muted-foreground">
            Cartões revistos (7d)
          </dt>
          <dd className="mt-2 font-heading text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
            {metrics.weeklyReviews}
          </dd>
          <p className="mt-1 text-xs tabular-nums text-muted-foreground">
            {metrics.retentionRatePct !== null
              ? `${metrics.retentionRatePct}% retenção · ${metrics.dueCardsCount} hoje`
              : `${metrics.dueCardsCount} pendente(s) hoje`}
          </p>
        </div>
        <div className="border-r border-border/70 p-4 sm:p-6">
          <dt className="text-xs font-medium text-muted-foreground">
            Páginas & Notas
          </dt>
          <dd className="mt-2 font-heading text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
            {metrics.learnedPagesCount} / {metrics.totalPagesCount}
          </dd>
          <p className="mt-1 text-xs tabular-nums text-muted-foreground">
            {metrics.totalQuickNotesCount} nota(s) rápida(s) · {metrics.sourcesReadyCount} fonte(s)
          </p>
        </div>
        <div className="p-4 sm:p-6">
          <dt className="text-xs font-medium text-muted-foreground">
            Média em quizzes
          </dt>
          <dd className="mt-2 font-heading text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
            {metrics.averageQuizScore !== null
              ? `${metrics.averageQuizScore}%`
              : '—'}
          </dd>
          <p className="mt-1 text-xs tabular-nums text-muted-foreground">
            {metrics.weeklyQuizzesCompleted} concluído(s) esta semana
          </p>
        </div>
      </dl>

      {/* GitHub-Style 12-Week Activity Heatmap */}
      <section
        aria-label="Mapa de atividade estilo GitHub"
        className="surface-card rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-sm font-semibold text-foreground">
              Consistência de estudo (últimas 12 semanas)
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Cada quadrado representa a soma real de revisões FSRS, sessões, leituras e notas editadas nesse dia.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span>Menos</span>
            <span className="h-3 w-3 rounded-[3px] bg-surface-elevated" />
            <span className="h-3 w-3 rounded-[3px] bg-accent-teal/30" />
            <span className="h-3 w-3 rounded-[3px] bg-accent-teal/55" />
            <span className="h-3 w-3 rounded-[3px] bg-accent-teal/80" />
            <span className="h-3 w-3 rounded-[3px] bg-accent-teal" />
            <span>Mais</span>
          </div>
        </div>

        {mounted ? (
          <div className="overflow-x-auto pb-1">
            <div className="inline-flex items-start gap-2">
              <div className="grid grid-rows-7 gap-1.5 pt-0.5 text-[10px] text-muted-foreground">
                {WEEKDAY_LABELS.map((wd, idx) => (
                  <span
                    key={wd}
                    className={cn(
                      'flex h-3.5 items-center leading-none',
                      idx % 2 === 0 ? 'opacity-0' : 'opacity-80'
                    )}
                  >
                    {wd}
                  </span>
                ))}
              </div>

              <div className="flex gap-1.5">
                {heatmapColumns.map((col, colIdx) => (
                  <div key={colIdx} className="grid grid-rows-7 gap-1.5">
                    {col.map((day, rowIdx) => {
                      if (!day) {
                        return <span key={rowIdx} className="h-3.5 w-3.5" />;
                      }
                      const intensity =
                        day.count === 0
                          ? 'bg-surface-elevated hover:ring-border'
                          : day.count <= 2
                            ? 'bg-accent-teal/30'
                            : day.count <= 5
                              ? 'bg-accent-teal/55'
                              : day.count <= 9
                                ? 'bg-accent-teal/80'
                                : 'bg-accent-teal';
                      const isSelected = activeDay?.dateKey === day.dateKey;
                      return (
                        <button
                          key={day.dateKey}
                          type="button"
                          onClick={() => setSelectedDay(day)}
                          onMouseEnter={() => setSelectedDay(day)}
                          title={`${day.label}: ${day.count} atividade(s)`}
                          aria-label={`${day.label}: ${day.count} atividades`}
                          className={cn(
                            'h-3.5 w-3.5 rounded-[3px] transition-transform duration-100 hover:scale-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            intensity,
                            isSelected && 'ring-1 ring-foreground ring-offset-1 ring-offset-surface'
                          )}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="h-28 w-full animate-pulse rounded-xl bg-surface-elevated" />
        )}

        {activeDay && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-elevated/60 px-3.5 py-2.5 text-xs">
            <span className="font-medium text-foreground">{activeDay.label}</span>
            <div className="flex flex-wrap items-center gap-4 tabular-nums text-muted-foreground">
              <span>{activeDay.count} atividade(s)</span>
              <span>{activeDay.minutes} min de estudo</span>
              <span>{activeDay.reviews} revisões</span>
              <span>{activeDay.notes} notas/páginas</span>
            </div>
          </div>
        )}
      </section>

      {/* Weekly Chart + Reading & Study Breakdown */}
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
        <section
          aria-label="Atividade dos últimos 7 dias"
          className="surface-card min-w-0 rounded-2xl p-5 sm:p-6 lg:col-span-2 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-sm font-semibold text-foreground">
              Minutos de estudo e revisões (últimos 7 dias)
            </h2>
          </div>

          <div className="h-52 w-full min-w-0 sm:h-60">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.dailySeries}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--popover)',
                      borderColor: 'var(--border)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: 'var(--foreground)',
                    }}
                  />
                  <Bar
                    dataKey="minutes"
                    name="Minutos"
                    fill="var(--chart-1)"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="reviews"
                    name="Revisões"
                    fill="var(--chart-2)"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full animate-pulse rounded-xl bg-surface-elevated" />
            )}
          </div>
        </section>

        <section
          aria-label="Resumo de leitura e estudo"
          className="surface-card min-w-0 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <h2 className="font-heading text-sm font-semibold text-foreground">
            Leitura & Domínio
          </h2>

          <div className="space-y-3 text-xs">
            <div className="rounded-xl bg-surface-elevated/60 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-accent-teal" />
                  Leitura na Biblioteca
                </span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {metrics.averageReadingProgress !== null ? `${metrics.averageReadingProgress}%` : '—'}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {metrics.sourcesInProgressCount} documento(s) em leitura ativa
              </p>
            </div>

            <div className="rounded-xl bg-surface-elevated/60 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-accent-teal" />
                  Baralhos FSRS
                </span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {metrics.totalCardsCount}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {metrics.todayReviewsCount} / {data.settings.dailyReviewGoal} revistos hoje
              </p>
            </div>

            <div className="rounded-xl bg-surface-elevated/60 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <StickyNote className="h-3.5 w-3.5 text-accent-teal" />
                  Notas rápidas
                </span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {metrics.totalQuickNotesCount}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Blocos individuais de apontamentos rápidos
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Chronological Activity Log */}
      <section
        aria-label="Histórico cronológico"
        className="surface-card rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <h2 className="font-heading text-sm font-semibold text-foreground">
          Histórico cronológico
        </h2>

        {data.activityEvents.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Ainda não existem eventos registados. Cria notas, lê fontes, revê cartões ou inicia uma sessão de estudo.
          </p>
        ) : (
          <ul className="divide-y divide-border/70 text-xs">
            {data.activityEvents.slice(0, 25).map((ev) => (
              <li
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3.5"
              >
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{ev.title}</p>
                  <p className="mt-0.5 text-muted-foreground">
                    {EVENT_LABELS[ev.event_type] || ev.event_type}
                  </p>
                </div>
                <span className="tabular-nums text-muted-foreground">
                  <FormattedDate
                    date={ev.created_at}
                    pattern="d 'de' MMM, HH:mm"
                  />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
