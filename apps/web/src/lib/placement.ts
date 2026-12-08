/**
 * The adaptive placement test, as pure functions. The test starts at A1 and asks a short block of
 * questions per level: passing the block moves up, failing it moves down, and the result is the
 * highest level passed. Nothing is stored between questions: replaying the history from the same
 * seed always asks the same questions.
 */
export const PLACEMENT_LEVELS = ["A0", "A1", "A2", "B1", "B2"] as const;
export type PlacementLevel = (typeof PLACEMENT_LEVELS)[number];

export const BLOCK_SIZE = 3;
export const MAX_QUESTIONS = PLACEMENT_LEVELS.length * BLOCK_SIZE;

export type BankEntry = { id: string; level: string };
export type Given = { id: string; correct: boolean };
export type Step =
  | { kind: "ask"; id: string }
  | { kind: "done"; level: PlacementLevel }
  /** The history does not belong to this bank and seed (e.g. a question was edited mid-test). */
  | { kind: "invalid" };

/** FNV-1a: a stable, seed-dependent order without storing anything. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export function nextStep(bank: BankEntry[], history: Given[], seed: string): Step {
  const blocks = PLACEMENT_LEVELS.map((level) =>
    bank.filter((q) => q.level === level).sort((a, b) => hash(seed + a.id) - hash(seed + b.id) || a.id.localeCompare(b.id)),
  );
  const filled = blocks.flatMap((b, i) => (b.length ? [i] : []));
  if (!filled.length) return { kind: "invalid" };

  const tried = new Set<number>();
  let passed = -1;
  let used = 0;
  let at: number | undefined = filled.find((i) => i >= 1) ?? filled[0]!;

  while (at !== undefined && !tried.has(at)) {
    const questions = blocks[at]!;
    const need = Math.min(BLOCK_SIZE, questions.length);
    const passAt = Math.floor(need / 2) + 1;
    let right = 0;
    let wrong = 0;
    for (let i = 0; right < passAt && wrong <= need - passAt; i++) {
      const q = questions[i]!;
      const given = history[used];
      if (!given) return { kind: "ask", id: q.id };
      if (given.id !== q.id) return { kind: "invalid" };
      used++;
      if (given.correct) right++;
      else wrong++;
    }
    tried.add(at);
    const current: number = at;
    if (right >= passAt) {
      passed = Math.max(passed, current);
      at = filled.find((i) => i > current);
    } else {
      at = filled.findLast((i) => i < current);
    }
  }

  if (used !== history.length) return { kind: "invalid" };
  return { kind: "done", level: PLACEMENT_LEVELS[Math.max(passed, 0)]! };
}

const ORDER = ["A0", "A1", "A2", "B1", "B2", "C1"];

export const covers = (b: { levelFrom: string; levelTo: string }, level: string) =>
  ORDER.indexOf(b.levelFrom) <= ORDER.indexOf(level) && ORDER.indexOf(level) <= ORDER.indexOf(b.levelTo);

/** Books covering the level; otherwise the nearest harder ones, otherwise the nearest easier ones. */
export function recommend<T extends { levelFrom: string; levelTo: string }>(books: T[], level: string, max = 3): T[] {
  const at = ORDER.indexOf(level);
  const from = (b: T) => ORDER.indexOf(b.levelFrom);
  const to = (b: T) => ORDER.indexOf(b.levelTo);
  const fits = books.filter((b) => covers(b, level));
  if (fits.length) return fits.slice(0, max);
  const above = books.filter((b) => from(b) > at).sort((a, b) => from(a) - from(b));
  if (above.length) return above.slice(0, max);
  return [...books].sort((a, b) => to(b) - to(a)).slice(0, max);
}
