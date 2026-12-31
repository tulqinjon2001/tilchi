import type { DrillRef } from "@tilchi/lang-ru/drill";

/** Right and wrong answers for each verb and each case, kept on this device to offer the weak ones. */
export type DrillStats = Record<string, { right: number; wrong: number }>;
export const DRILL_STATS = "drill:stats";

export const drillTopic = (r: DrillRef) => (r.k === "verb" ? `verb:${r.verb}` : `case:${r.case}`);

export function addDrillStats(stats: DrillStats, answers: { ref: DrillRef; ok: boolean }[]): DrillStats {
  const next = { ...stats };
  for (const { ref, ok } of answers) {
    const s = next[drillTopic(ref)] ?? { right: 0, wrong: 0 };
    next[drillTopic(ref)] = { right: s.right + (ok ? 1 : 0), wrong: s.wrong + (ok ? 0 : 1) };
  }
  return next;
}

/** Ids answered right less than 80% of the time, the worst first. */
export function weakTopics(stats: DrillStats, kind: DrillRef["k"]): string[] {
  const rate = (s: { right: number; wrong: number }) => s.right / (s.right + s.wrong);
  return Object.entries(stats).filter(([k, s]) => k.startsWith(`${kind}:`) && rate(s) < 0.8)
    .sort(([, a], [, b]) => rate(a) - rate(b)).map(([k]) => k.slice(kind.length + 1));
}
