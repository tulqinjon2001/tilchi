import { createEmptyCard, fsrs, type Card, type Grade, type State } from "ts-fsrs";

export type RatingValue = 1 | 2 | 3 | 4; // 1 Bilmadim, 2 Qiyin, 3 Yaxshi, 4 Oson

/** Scheduling state as stored in UserCard (and mirrored in Dexie). */
export interface CardState {
  state: number;
  stability: number;
  difficulty: number;
  due: Date;
  reps: number;
  lapses: number;
  lastReview: Date | null;
}

export interface ReviewEvent {
  rating: RatingValue;
  reviewedAt: Date;
}

// Fuzz is off by default in ts-fsrs, which keeps replays deterministic.
const scheduler = fsrs();

function fromState(s: CardState): Card {
  const lastReview = s.lastReview ?? undefined;
  return {
    due: s.due,
    stability: s.stability,
    difficulty: s.difficulty,
    elapsed_days: 0,
    scheduled_days: lastReview ? Math.max(0, Math.round((s.due.getTime() - lastReview.getTime()) / 864e5)) : 0,
    reps: s.reps,
    lapses: s.lapses,
    state: s.state as State,
    last_review: lastReview,
  };
}

function toState(c: Card): CardState {
  return {
    state: c.state,
    stability: c.stability,
    difficulty: c.difficulty,
    due: c.due,
    reps: c.reps,
    lapses: c.lapses,
    lastReview: c.last_review ?? null,
  };
}

export function newCardState(now: Date): CardState {
  return toState(createEmptyCard(now));
}

/** Apply one review to an existing state (used on the client for instant feedback). */
export function nextCardState(prev: CardState, rating: RatingValue, at: Date): CardState {
  return toState(scheduler.next(fromState(prev), at, rating as Grade).card);
}

/**
 * Rebuild a card from its full review history. Reviews are append-only, so the
 * server recomputes card state from the log instead of trusting client state.
 * Order is by time, ties broken by input order.
 */
export function replayCard(reviews: ReviewEvent[], createdAt: Date): CardState {
  const sorted = reviews
    .map((r, i) => ({ r, i }))
    .sort((a, b) => a.r.reviewedAt.getTime() - b.r.reviewedAt.getTime() || a.i - b.i)
    .map((x) => x.r);
  let card = createEmptyCard(createdAt);
  for (const r of sorted) card = scheduler.next(card, r.reviewedAt, r.rating as Grade).card;
  return toState(card);
}
