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

export interface HeatmapDay {
  dateKey: string;
  count: number;
  label: string;
  minutes: number;
  reviews: number;
  notes: number;
  weekday: number; // 0 = Sun ... 6 = Sat
}

export interface StudyMetricsSummary {
  dueCardsCount: number;
  totalCardsCount: number;
  totalPagesCount: number;
  learnedPagesCount: number;
  totalQuickNotesCount: number;
  sourcesReadyCount: number;
  sourcesInProgressCount: number;
  averageReadingProgress: number | null;
  weeklyMinutes: number;
  weeklyReviews: number;
  todayReviewsCount: number;
  dailyGoalProgressPct: number;
  retentionRatePct: number | null;
  weeklyQuizzesCompleted: number;
  averageQuizScore: number | null;
  currentStreakDays: number;
  bestStreakDays: number;
  dailySeries: DailyActivityPoint[];
  heatmapDays: HeatmapDay[];
}

export function computeStudyMetrics(
  snapshot: WorkspaceSnapshot,
  now: Date = new Date(),
  options?: { utc?: boolean }
): StudyMetricsSummary {
  const useUtc = Boolean(options?.utc);
  const dayMs = 24 * 60 * 60 * 1000;
  const todayStartMs = useUtc
    ? Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    : startOfDay(now).getTime();
  const weekCutoff = useUtc
    ? todayStartMs - 6 * dayMs
    : subDays(startOfDay(now), 6).getTime();

  const dayForOffset = (daysAgo: number) => {
    if (!useUtc) {
      const d = subDays(startOfDay(now), daysAgo);
      return {
        startMs: d.getTime(),
        endMs: d.getTime() + dayMs,
        displayDate: d,
      };
    }
    const startMs = todayStartMs - daysAgo * dayMs;
    const utcDate = new Date(startMs);
    return {
      startMs,
      endMs: startMs + dayMs,
      displayDate: new Date(
        utcDate.getUTCFullYear(),
        utcDate.getUTCMonth(),
        utcDate.getUTCDate()
      ),
    };
  };

  const quickNotes = snapshot.quickNotes ?? [];
  const activeCards = snapshot.flashcards.filter((c) => !c.archived);
  const dueCardsCount = activeCards.filter((c) => isCardDue(c.due_at, now)).length;

  const learnedPagesCount = snapshot.pages.filter(
    (p) => p.learning_status === 'learned'
  ).length;

  const readySources = snapshot.sources.filter(
    (s) => s.processing_status === 'ready'
  );
  const sourcesReadyCount = readySources.length;
  const sourcesWithProgress = readySources.filter(
    (s) => typeof s.reading_progress === 'number' && s.reading_progress > 0
  );
  const sourcesInProgressCount = sourcesWithProgress.filter(
    (s) => (s.reading_progress ?? 0) < 100
  ).length;
  const averageReadingProgress =
    sourcesWithProgress.length > 0
      ? Math.round(
          sourcesWithProgress.reduce((acc, s) => acc + (s.reading_progress ?? 0), 0) /
            sourcesWithProgress.length
        )
      : null;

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

  const todayReviewsCount = snapshot.reviewLogs.filter((r) => {
    const ts = new Date(r.reviewed_at).getTime();
    return ts >= todayStartMs && ts < todayStartMs + dayMs;
  }).length;

  const dailyGoal = Math.max(1, snapshot.settings.dailyReviewGoal || 20);
  const dailyGoalProgressPct = Math.min(
    100,
    Math.round((todayReviewsCount / dailyGoal) * 100)
  );

  const retentionRatePct =
    snapshot.reviewLogs.length > 0
      ? Math.round(
          (snapshot.reviewLogs.filter(
            (r) => r.rating === 'good' || r.rating === 'easy'
          ).length /
            snapshot.reviewLogs.length) *
            100
        )
      : null;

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
    const { startMs: dayStartMs, endMs: dayEndMs, displayDate } = dayForOffset(i);
    const key = format(displayDate, 'yyyy-MM-dd');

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
      label: format(displayDate, 'EEE', { locale: pt }),
      minutes: dayMinutes,
      reviews: dayReviews,
      events: dayEvents,
    });
  }

  // Build 84-day (12-week) GitHub-style contribution heatmap
  const heatmapDays: HeatmapDay[] = [];
  for (let i = 83; i >= 0; i--) {
    const { startMs: dayStartMs, endMs: dayEndMs, displayDate } = dayForOffset(i);
    const key = format(displayDate, 'yyyy-MM-dd');

    const dayEvents = snapshot.activityEvents.filter((e) => {
      const ts = new Date(e.created_at).getTime();
      return ts >= dayStartMs && ts < dayEndMs;
    });

    const dayReviews = snapshot.reviewLogs.filter((r) => {
      const ts = new Date(r.reviewed_at).getTime();
      return ts >= dayStartMs && ts < dayEndMs;
    }).length;

    const dayMinutes = Math.round(
      snapshot.studySessions
        .filter((s) => {
          const ts = new Date(s.started_at).getTime();
          return s.status === 'completed' && ts >= dayStartMs && ts < dayEndMs;
        })
        .reduce((sum, s) => sum + clampStudyDuration(s.duration_seconds), 0) / 60
    );

    const dayNotes = dayEvents.filter(
      (e) =>
        e.event_type === 'page_created' ||
        e.event_type === 'page_updated' ||
        e.event_type === 'note_created' ||
        e.event_type === 'note_updated'
    ).length;

    const count = dayEvents.length + dayReviews;

    heatmapDays.push({
      dateKey: key,
      count,
      label: format(displayDate, "d 'de' MMM", { locale: pt }),
      minutes: dayMinutes,
      reviews: dayReviews,
      notes: dayNotes,
      weekday: useUtc ? new Date(dayStartMs).getUTCDay() : displayDate.getDay(),
    });
  }

  // Real consecutive activity streaks from heatmapDays (chronological oldest -> newest)
  let bestStreakDays = 0;
  let running = 0;
  for (const day of heatmapDays) {
    if (day.count > 0) {
      running += 1;
      if (running > bestStreakDays) bestStreakDays = running;
    } else {
      running = 0;
    }
  }

  // Current streak: count backwards from today (allow today to be 0 if yesterday was active)
  let currentStreakDays = 0;
  const lastIdx = heatmapDays.length - 1;
  const startIdx =
    lastIdx >= 0 && heatmapDays[lastIdx].count > 0
      ? lastIdx
      : lastIdx - 1 >= 0 && heatmapDays[lastIdx - 1].count > 0
        ? lastIdx - 1
        : -1;
  if (startIdx >= 0) {
    for (let idx = startIdx; idx >= 0; idx--) {
      if (heatmapDays[idx].count > 0) currentStreakDays += 1;
      else break;
    }
  }

  return {
    dueCardsCount,
    totalCardsCount: activeCards.length,
    totalPagesCount: snapshot.pages.length,
    learnedPagesCount,
    totalQuickNotesCount: quickNotes.length,
    sourcesReadyCount,
    sourcesInProgressCount,
    averageReadingProgress,
    weeklyMinutes: Math.round(weeklySeconds / 60),
    weeklyReviews,
    todayReviewsCount,
    dailyGoalProgressPct,
    retentionRatePct,
    weeklyQuizzesCompleted: weeklyAttempts.length,
    averageQuizScore,
    currentStreakDays,
    bestStreakDays,
    dailySeries,
    heatmapDays,
  };
}
