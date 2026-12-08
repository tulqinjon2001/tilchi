import type { DailyStatRow } from "@/lib/offline/db";

export interface DayTotal { day: string; minutes: number; xp: number; cardsReviewed: number }

/** The `n` learning days ending at `today`, oldest first, with zeros for the quiet ones. */
export function lastDays(rows: DailyStatRow[], learnerId: string, today: string, n: number): DayTotal[] {
  const mine = new Map(rows.filter((r) => r.learnerId === learnerId).map((r) => [r.day, r]));
  const end = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => {
    const day = new Date(end - (n - 1 - i) * 864e5).toISOString().slice(0, 10);
    const r = mine.get(day);
    return { day, minutes: r?.minutes ?? 0, xp: r?.xp ?? 0, cardsReviewed: r?.cardsReviewed ?? 0 };
  });
}

/** "2026-03-09" -> "09.03" */
export const dayLabel = (day: string) => `${day.slice(8, 10)}.${day.slice(5, 7)}`;
