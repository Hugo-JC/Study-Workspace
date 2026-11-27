import {
  createEmptyCard,
  fsrs,
  Rating,
  type Card,
  type Grade,
} from 'ts-fsrs';
import type { FSRSRatingKey, SerializedFSRSState } from '../../types/workspace';

const scheduler = fsrs({
  request_retention: 0.9,
  enable_fuzz: false,
});

const RATING_MAP: Record<FSRSRatingKey, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

export function serializeCard(card: Card): SerializedFSRSState {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review ? card.last_review.toISOString() : undefined,
  };
}

export function deserializeCard(state: SerializedFSRSState): Card {
  return {
    due: new Date(state.due),
    stability: state.stability,
    difficulty: state.difficulty,
    elapsed_days: state.elapsed_days,
    scheduled_days: state.scheduled_days,
    reps: state.reps,
    lapses: state.lapses,
    state: state.state,
    last_review: state.last_review ? new Date(state.last_review) : undefined,
  };
}

export function createInitialFSRSState(now: Date = new Date()): SerializedFSRSState {
  const empty = createEmptyCard(now);
  return serializeCard(empty);
}

export function reviewCardWithFSRS(
  currentState: SerializedFSRSState,
  ratingKey: FSRSRatingKey,
  now: Date = new Date()
): {
  nextState: SerializedFSRSState;
  dueAt: string;
  elapsedDays: number;
  scheduledDays: number;
} {
  const card = deserializeCard(currentState);
  const grade = RATING_MAP[ratingKey];
  const record = scheduler.next(card, now, grade);

  return {
    nextState: serializeCard(record.card),
    dueAt: record.card.due.toISOString(),
    elapsedDays: record.log.elapsed_days,
    scheduledDays: record.log.scheduled_days,
  };
}

export function formatIntervalLabel(due: Date, now: Date): string {
  const diffMs = Math.max(0, due.getTime() - now.getTime());
  const minutes = Math.round(diffMs / 60000);
  if (minutes < 60) {
    return minutes <= 1 ? '1 min' : `${minutes} min`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return hours === 1 ? '1 hora' : `${hours} horas`;
  }
  const days = Math.round(hours / 24);
  if (days < 30) {
    return days === 1 ? '1 dia' : `${days} dias`;
  }
  const months = Math.round(days / 30);
  return months === 1 ? '1 mês' : `${months} meses`;
}

export function previewFSRSIntervals(
  currentState: SerializedFSRSState,
  now: Date = new Date()
): Record<FSRSRatingKey, string> {
  const card = deserializeCard(currentState);
  const outcomes = scheduler.repeat(card, now);

  return {
    again: formatIntervalLabel(outcomes[Rating.Again].card.due, now),
    hard: formatIntervalLabel(outcomes[Rating.Hard].card.due, now),
    good: formatIntervalLabel(outcomes[Rating.Good].card.due, now),
    easy: formatIntervalLabel(outcomes[Rating.Easy].card.due, now),
  };
}

export function isCardDue(dueAtIso: string, now: Date = new Date()): boolean {
  return new Date(dueAtIso).getTime() <= now.getTime();
}
