import { format, startOfDay, subDays } from 'date-fns';
import { pt } from 'date-fns/locale';
import type { WorkspaceSnapshot } from '../../types/workspace';
import { isCardDue } from '../fsrs/adapter';

const MAX_SESSION_SECONDS = 4 * 60 * 60; // 4h cap against abandoned timers

export function clampStudyDuration(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds < 0) return 0;
  return Math.min(Math.round(seconds), MAX_SESSION_SECONDS);
}

export interface DailyActivityPoint {
  dateKey: string;
  label: string;
  minutes: number;
  reviews: number;
  events: number;
}

export interface StudyMetricsSummary {
  dueCardsCount: number;
  totalCardsCount: number;
  totalPagesCount: number;
  learnedPagesCount: number;
  sourcesReadyCount: number;
  weeklyMinutes: number;
  weeklyReviews: number;
  weeklyQuizzesCompleted: number;
  averageQuizScore: number | null;
  dailySeries: DailyActivityPoint[];
  heatmapDays: Array<{ dateKey: string; count: number; label: string }>;
}

export function computeStudyMetrics(
  snapshot: WorkspaceSnapshot,
  now: Date = new Date()
): StudyMetricsSummary {
  const todayStart = startOfDay(now);
  const weekCutoff = subDays(todayStart, 6).getTime();

  const activeCards = snapshot.flashcards.filter((c) => !c.archived);
  const dueCardsCount = activeCards.filter((c) => isCardDue(c.due_at, now)).length;

  const learnedPagesCount = snapshot.pages.filter(
    (p) => p.learning_status === 'learned'
  ).length;

  const sourcesReadyCount = snapshot.sources.filter(
    (s) => s.processing_status === 'ready'
  ).length;

  const weeklySessions = snapshot.studySessions.filter(
    (s) =>
      s.status === 'completed' &&
      new Date(s.started_at).getTime() >= weekCutoff
  );

  const weeklySeconds = weeklySessions.reduce(
    (acc, s) => acc + clampStudyDuration(s.duration_seconds),
    0
  );

  const weeklyReviews = snapshot.reviewLogs.filter(
    (r) => new Date(r.reviewed_at).getTime() >= weekCutoff
  ).length;

  const weeklyAttempts = snapshot.quizAttempts.filter(
    (a) => new Date(a.completed_at).getTime() >= weekCutoff
  );

  const averageQuizScore =
    snapshot.quizAttempts.length > 0
      ? Math.round(
          snapshot.quizAttempts.reduce((acc, a) => acc + a.score, 0) /
            snapshot.quizAttempts.length
        )
      : null;

  const dailySeries: DailyActivityPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const day = subDays(todayStart, i);
    const key = format(day, 'yyyy-MM-dd');
    const dayStartMs = day.getTime();
    const dayEndMs = dayStartMs + 24 * 60 * 60 * 1000;

    const dayMinutes = Math.round(
      snapshot.studySessions
        .filter((s) => {
          const ts = new Date(s.started_at).getTime();
          return s.status === 'completed' && ts >= dayStartMs && ts < dayEndMs;
        })
        .reduce((sum, s) => sum + clampStudyDuration(s.duration_seconds), 0) / 60
    );

    const dayReviews = snapshot.reviewLogs.filter((r) => {
      const ts = new Date(r.reviewed_at).getTime();
      return ts >= dayStartMs && ts < dayEndMs;
    }).length;

    const dayEvents = snapshot.activityEvents.filter((e) => {
      const ts = new Date(e.created_at).getTime();
      return ts >= dayStartMs && ts < dayEndMs;
    }).length;

    dailySeries.push({
      dateKey: key,
      label: format(day, 'EEE', { locale: pt }),
      minutes: dayMinutes,
      reviews: dayReviews,
      events: dayEvents,
    });
  }

  const heatmapDays: Array<{ dateKey: string; count: number; label: string }> = [];
  for (let i = 27; i >= 0; i--) {
    const day = subDays(todayStart, i);
    const key = format(day, 'yyyy-MM-dd');
    const dayStartMs = day.getTime();
    const dayEndMs = dayStartMs + 24 * 60 * 60 * 1000;

    const count =
      snapshot.activityEvents.filter((e) => {
        const ts = new Date(e.created_at).getTime();
        return ts >= dayStartMs && ts < dayEndMs;
      }).length +
      snapshot.reviewLogs.filter((r) => {
        const ts = new Date(r.reviewed_at).getTime();
        return ts >= dayStartMs && ts < dayEndMs;
      }).length;

    heatmapDays.push({
      dateKey: key,
      count,
      label: format(day, "d 'de' MMM", { locale: pt }),
    });
  }

  return {
    dueCardsCount,
    totalCardsCount: activeCards.length,
    totalPagesCount: snapshot.pages.length,
    learnedPagesCount,
    sourcesReadyCount,
    weeklyMinutes: Math.round(weeklySeconds / 60),
    weeklyReviews,
    weeklyQuizzesCompleted: weeklyAttempts.length,
    averageQuizScore,
    dailySeries,
    heatmapDays,
  };
}
