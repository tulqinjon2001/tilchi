/**
 * Streak rules: a day counts when it earned at least 1 XP. Every 7th day of a streak earns a
 * freeze (at most 2); a freeze covers one missed day automatically. Frozen days do not count.
 * Recomputed from history, so late offline syncs land in the right place.
 */
export const FREEZE_EVERY = 7;
export const MAX_FREEZE = 2;

export interface Streak {
  streak: number;
  freeze: number;
  best: number;
  last: string | null; // last active day, "YYYY-MM-DD"
}

const missedBetween = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 864e5) - 1);

export function streakFrom(activeDays: string[]): Streak {
  let streak = 0, freeze = 0, best = 0;
  let last: string | null = null;
  for (const day of [...new Set(activeDays)].sort()) {
    const missed = last ? missedBetween(last, day) : 0;
    if (!last || missed > freeze) {
      streak = 1;
      freeze = 0;
    } else {
      freeze -= missed;
      streak += 1;
    }
    if (streak % FREEZE_EVERY === 0) freeze = Math.min(MAX_FREEZE, freeze + 1);
    best = Math.max(best, streak);
    last = day;
  }
  return { streak, freeze, best, last };
}

/** What to show today: a stored streak dies once more days were missed than freezes can cover. */
export function currentStreak(s: { streak: number; freeze: number; last: string | null }, today: string) {
  if (!s.last) return { streak: 0, freeze: 0 };
  const missed = missedBetween(s.last, today);
  return missed > s.freeze ? { streak: 0, freeze: 0 } : { streak: s.streak, freeze: s.freeze - missed };
}
