/** "left => right" lines used by the AI editor for mistakes and golden questions. Pure, shared by server and client. */
export type Pairs = { pairs: [string, string][]; errors: string[] };

export function parsePairs(text: string): Pairs {
  const pairs: [string, string][] = [];
  const errors: string[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const at = line.indexOf("=>");
    const a = at < 0 ? "" : line.slice(0, at).trim();
    const b = at < 0 ? "" : line.slice(at + 2).trim();
    if (!a || !b) errors.push(`${i + 1}-qator: “savol => javob” ko‘rinishida yozing`);
    else pairs.push([a, b]);
  });
  return { pairs, errors };
}

export const formatPairs = (pairs: [string, string][]) => pairs.map(([a, b]) => `${a} => ${b}`).join("\n");

export const MIN_EVAL_CASES = 20;
export const MAX_EVAL_CASES = 60;
export const MIN_EVAL_PASS_RATE = 0.9;

export type EvalCaseState = { lastPassed: boolean | null; lastRunAt: Date | null };
/** Same rules as the publish gate, for the editor's status banner. */
export function evalStatus(cases: EvalCaseState[], lessonUpdatedAt: Date, guideUpdatedAt: Date | null) {
  const run = cases.filter((c) => c.lastPassed !== null && c.lastRunAt);
  const passed = run.filter((c) => c.lastPassed).length;
  const rate = cases.length ? passed / cases.length : 0;
  const oldest = run.length ? Math.min(...run.map((c) => c.lastRunAt!.getTime())) : 0;
  const lastEdit = Math.max(lessonUpdatedAt.getTime(), guideUpdatedAt?.getTime() ?? 0);
  return {
    total: cases.length, run: run.length, passed, rate,
    stale: run.length > 0 && lastEdit > oldest,
    ready: cases.length >= MIN_EVAL_CASES && run.length === cases.length && rate >= MIN_EVAL_PASS_RATE && !(lastEdit > oldest),
  };
}
