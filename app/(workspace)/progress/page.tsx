'use client';

import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FormattedDate, useIsClient } from '@/components/shared/FormattedDate';
import { SEED_ANCHOR_MS } from '@/lib/data/seed';
import { computeStudyMetrics } from '@/lib/progress/metrics';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { ActivityEventType } from '@/types/workspace';

const EVENT_LABELS: Record<ActivityEventType, string> = {
  page_created: 'Página criada',
  page_updated: 'Nota atualizada',
  page_status_changed: 'Estado de aprendizagem alterado',
  source_uploaded: 'Fonte importada',
  flashcard_reviewed: 'Flashcard revisto',
  quiz_completed: 'Quiz concluído',
  study_session_completed: 'Sessão de estudo concluída',
};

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

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8 sm:space-y-8">
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Progresso
        </h1>
        <p className="text-sm text-muted-foreground">
          Indicadores baseados exclusivamente em sessões iniciadas, revisões FSRS, quizzes e notas reais.
        </p>
      </div>

      {/* Top Metrics Strip — Clean 2x2 mobile / 4-col desktop KPI grid */}
      <dl className="surface-card grid grid-cols-2 overflow-hidden rounded-2xl lg:grid-cols-4">
        <div className="border-r border-b border-border/70 p-4 sm:p-6 lg:border-b-0">
          <dt className="text-xs font-medium text-muted-foreground">
            Tempo semanal
          </dt>
          <dd className="mt-2 font-heading text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
            {metrics.weeklyMinutes} min
          </dd>
        </div>
        <div className="border-b border-border/70 p-4 sm:p-6 lg:border-r lg:border-b-0">
          <dt className="text-xs font-medium text-muted-foreground">
            Cartões revistos (7d)
          </dt>
          <dd className="mt-2 font-heading text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
            {metrics.weeklyReviews}
          </dd>
          <p className="mt-1 text-xs tabular-nums text-muted-foreground">
            {metrics.dueCardsCount} pendente(s) hoje
          </p>
        </div>
        <div className="border-r border-border/70 p-4 sm:p-6">
          <dt className="text-xs font-medium text-muted-foreground">
            Páginas aprendidas
          </dt>
          <dd className="mt-2 font-heading text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
            {metrics.learnedPagesCount} / {metrics.totalPagesCount}
          </dd>
          <p className="mt-1 text-xs tabular-nums text-muted-foreground">
            {metrics.sourcesReadyCount} fonte(s) pronta(s)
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

      {/* Weekly Chart + 28-day Activity Calendar */}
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
          aria-label="Calendário de atividade de 28 dias"
          className="surface-card min-w-0 rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div>
            <h2 className="font-heading text-sm font-semibold text-foreground">
              Últimos 28 dias
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Consistência de atividade real
            </p>
          </div>

          {mounted ? (
            <div className="grid grid-cols-7 gap-2">
              {metrics.heatmapDays.map((day) => {
                const intensity =
                  day.count === 0
                    ? 'bg-surface-elevated'
                    : day.count <= 2
                      ? 'bg-accent-teal/35'
                      : day.count <= 5
                        ? 'bg-accent-teal/65'
                        : 'bg-accent-teal';
                return (
                  <div
                    key={day.dateKey}
                    title={`${day.label}: ${day.count} evento(s)`}
                    aria-label={`${day.label}: ${day.count} eventos`}
                    className={`aspect-square rounded-lg ${intensity}`}
                  />
                );
              })}
            </div>
          ) : (
            <div className="h-36 w-full animate-pulse rounded-xl bg-surface-elevated" />
          )}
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
            Ainda não existem eventos registados. Cria notas, revê cartões ou inicia uma sessão de estudo.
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
