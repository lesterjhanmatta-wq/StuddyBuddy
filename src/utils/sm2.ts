import { CardState, Flashcard, ReviewRating, StudySettings } from '../types/study';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;
export const MINUTE_MS = 60 * 1000;

export interface ScheduleOutcome {
  state: CardState;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  dueAt: number;
  intervalLabel: string;
}

export type MaturityTier = 'New' | 'Learning' | 'Young' | 'Mature';

export function formatIntervalLabel(intervalDays: number): string {
  if (intervalDays < 1 / 24) {
    const mins = Math.max(1, Math.round(intervalDays * 24 * 60));
    return `${mins}m`;
  }
  if (intervalDays < 1) {
    const hours = Math.max(1, Math.round(intervalDays * 24));
    return `${hours}h`;
  }
  if (intervalDays < 30) {
    const days = Math.round(intervalDays);
    return `${days}d`;
  }
  if (intervalDays < 365) {
    const months = (intervalDays / 30).toFixed(1).replace(/\.0$/, '');
    return `${months}mo`;
  }
  const years = (intervalDays / 365).toFixed(1).replace(/\.0$/, '');
  return `${years}y`;
}

export function calculateNextSchedule(
  card: Flashcard,
  rating: ReviewRating,
  nowMs: number = Date.now(),
  settings?: StudySettings
): ScheduleOutcome {
  const minEase = 1.3;
  const maxEase = 3.0;
  let ease = card.easeFactor || (settings?.startingEase ?? 2.5);
  let reps = card.repetitions;
  let lapses = card.lapses;
  let intervalDays = card.intervalDays;
  let nextState: CardState = card.state;

  if (rating === 1) {
    // Again: reset repetition streak, record lapse if previously graduated
    if (card.state === 'review' || card.repetitions > 0) {
      lapses += 1;
    }
    reps = 0;
    ease = Math.max(minEase, Number((ease - 0.2).toFixed(2)));
    intervalDays = 10 / (24 * 60); // 10 minutes in days
    nextState = card.state === 'new' ? 'learning' : 'relearning';
  } else if (card.state === 'new' || card.state === 'learning' || card.state === 'relearning') {
    if (rating === 2) {
      // Hard while learning
      intervalDays = 0.5; // 12 hours
      nextState = card.state === 'new' ? 'learning' : card.state;
    } else if (rating === 3) {
      // Good: graduate to 1 day (or 3 days if already had a learning step)
      reps = Math.max(1, reps + 1);
      intervalDays = card.repetitions === 0 ? 1 : 3;
      nextState = 'review';
    } else {
      // Easy: graduate immediately to 4 days with ease boost
      reps = Math.max(1, reps + 1);
      ease = Math.min(maxEase, Number((ease + 0.15).toFixed(2)));
      intervalDays = 4;
      nextState = 'review';
    }
  } else {
    // Graduated review card (SM-2)
    if (rating === 2) {
      // Hard
      ease = Math.max(minEase, Number((ease - 0.15).toFixed(2)));
      intervalDays = Math.max(1, Math.round(Math.max(1, intervalDays) * 1.2));
      reps += 1;
      nextState = 'review';
    } else if (rating === 3) {
      // Good
      reps += 1;
      if (reps === 1) {
        intervalDays = 1;
      } else if (reps === 2) {
        intervalDays = 6;
      } else {
        intervalDays = Math.max(1, Math.round(intervalDays * ease));
      }
      nextState = 'review';
    } else {
      // Easy
      reps += 1;
      ease = Math.min(maxEase, Number((ease + 0.15).toFixed(2)));
      const base = reps === 1 ? 4 : reps === 2 ? 8 : Math.round(intervalDays * ease * 1.3);
      intervalDays = Math.max(2, base);
      nextState = 'review';
    }
  }

  const dueAt = nowMs + Math.round(intervalDays * DAY_MS);

  return {
    state: nextState,
    easeFactor: ease,
    intervalDays,
    repetitions: reps,
    lapses,
    dueAt,
    intervalLabel: formatIntervalLabel(intervalDays),
  };
}

export function previewRatingIntervals(
  card: Flashcard,
  nowMs: number = Date.now(),
  settings?: StudySettings
): Record<ReviewRating, string> {
  return {
    1: calculateNextSchedule(card, 1, nowMs, settings).intervalLabel,
    2: calculateNextSchedule(card, 2, nowMs, settings).intervalLabel,
    3: calculateNextSchedule(card, 3, nowMs, settings).intervalLabel,
    4: calculateNextSchedule(card, 4, nowMs, settings).intervalLabel,
  };
}

export function isCardDue(card: Flashcard, nowMs: number = Date.now()): boolean {
  return card.dueAt <= nowMs;
}

export function getMaturityTier(card: Flashcard): MaturityTier {
  if (card.state === 'new') return 'New';
  if (card.state === 'learning' || card.state === 'relearning' || card.intervalDays < 1) {
    return 'Learning';
  }
  if (card.intervalDays < 21) return 'Young';
  return 'Mature';
}

export function formatRelativeDue(dueAt: number, nowMs: number = Date.now()): string {
  const diffMs = dueAt - nowMs;
  if (diffMs <= 0) {
    const overdueDays = Math.floor(Math.abs(diffMs) / DAY_MS);
    if (overdueDays >= 1) return `Overdue ${overdueDays}d`;
    return 'Due now';
  }
  if (diffMs < HOUR_MS) {
    const mins = Math.max(1, Math.round(diffMs / MINUTE_MS));
    return `In ${mins}m`;
  }
  if (diffMs < DAY_MS) {
    const hrs = Math.max(1, Math.round(diffMs / HOUR_MS));
    return `In ${hrs}h`;
  }
  const days = Math.round(diffMs / DAY_MS);
  return `In ${days}d`;
}

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeStreak(dailyActivity: { date: string; reviews: number; quizzes: number }[]): number {
  const activeMap = new Map<string, number>();
  for (const entry of dailyActivity) {
    activeMap.set(entry.date, entry.reviews + entry.quizzes);
  }

  let streak = 0;
  const cursor = new Date();
  const todayKey = toLocalDateKey(cursor);
  // If today has 0 activity yet, allow streak from yesterday to stay intact
  if ((activeMap.get(todayKey) ?? 0) === 0) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (true) {
    const key = toLocalDateKey(cursor);
    if ((activeMap.get(key) ?? 0) > 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}
