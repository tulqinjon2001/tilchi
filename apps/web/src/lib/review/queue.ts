import { nextCardState, type RatingValue } from "@tilchi/srs";
import type { CardRow } from "@/lib/offline/db";

/** Learning steps are minutes long: rather than end the session, show them a little early. */
export const LEARN_AHEAD_MS = 20 * 60_000;

const NEW = 0, REVIEW = 2; // ts-fsrs states; 1 and 3 are (re)learning

const byDue = (a: CardRow, b: CardRow) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id);

export interface Queue {
  next: CardRow | null;
  /** Still to do now: due reviews and learning cards, plus the new cards allowed today. */
  due: number;
  fresh: number;
  /** When the earliest remaining card comes up, if nothing is left now. */
  later: string | null;
}

export function buildQueue(cards: CardRow[], now: Date, newLeft: number): Queue {
  const at = now.toISOString();
  const learning = cards.filter((c) => c.state !== NEW && c.state !== REVIEW).sort(byDue);
  const reviews = cards.filter((c) => c.state === REVIEW && c.due <= at).sort(byDue);
  const fresh = cards.filter((c) => c.state === NEW).sort(byDue).slice(0, Math.max(0, newLeft));
  const dueLearning = learning.filter((c) => c.due <= at);
  const ahead = learning.filter((c) => c.due <= new Date(now.getTime() + LEARN_AHEAD_MS).toISOString());

  const next = dueLearning[0] ?? reviews[0] ?? fresh[0] ?? ahead[0] ?? null;
  const later = next ? null : (cards.filter((c) => c.state !== NEW).sort(byDue)[0]?.due ?? null);
  return { next, due: ahead.length + reviews.length, fresh: fresh.length, later };
}

/** When the card would come back for each answer: shown on the buttons. */
export function previewIntervals(card: CardRow, now: Date): Record<RatingValue, number> {
  const state = { ...card, due: new Date(card.due), lastReview: card.lastReview ? new Date(card.lastReview) : null };
  const ms = (r: RatingValue) => nextCardState(state, r, now).due.getTime() - now.getTime();
  return { 1: ms(1), 2: ms(2), 3: ms(3), 4: ms(4) };
}

/** Short Uzbek duration: "10 daq", "3 soat", "5 kun", "2 oy", "1 yil". */
export function shortDuration(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `${min} daq`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `${hours} soat`;
  const days = Math.round(hours / 24);
  if (days < 31) return `${days} kun`;
  return days < 365 ? `${Math.round(days / 30)} oy` : `${Math.round(days / 365)} yil`;
}

/** A rough promise of how long `n` cards take: about eight seconds each. */
export const reviewMinutes = (n: number) => Math.max(1, Math.round((n * 8) / 60));
