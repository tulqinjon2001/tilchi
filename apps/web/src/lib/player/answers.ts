import type { ItemAnswer, ItemPublic } from "@tilchi/content-schema";

/** A learner's draft has the same shape as the answer that is sent to the server. */
export function emptyAnswer(item: ItemPublic): ItemAnswer {
  switch (item.kind) {
    case "choice": return { kind: "choice", selected: [] };
    case "order": return { kind: "order", sequence: [] };
    case "match": return { kind: "match", pairs: [] };
    default: return { kind: item.kind, text: "" };
  }
}

export function isComplete(item: ItemPublic, a: ItemAnswer): boolean {
  switch (a.kind) {
    case "choice": return a.selected.length > 0;
    case "order": return item.kind === "order" && a.sequence.length === item.tokens.length;
    case "match": return item.kind === "match" && a.pairs.length === item.left.length;
    default: return a.text.trim().length > 0;
  }
}

export const toggleChoice = (selected: number[], i: number, multi: boolean): number[] =>
  !multi ? [i] : selected.includes(i) ? selected.filter((x) => x !== i) : [...selected, i].sort((a, b) => a - b);

/** Pair `left` with `right`; null removes the pair. */
export function setPair(pairs: [number, number][], left: number, right: number | null): [number, number][] {
  const rest = pairs.filter(([l]) => l !== left);
  return right === null ? rest : [...rest, [left, right] as [number, number]].sort((a, b) => a[0] - b[0]);
}

/** Indexes of the tokens not yet placed (equal words are separate tokens). */
export function freeTokens(tokens: string[], sequence: string[]): number[] {
  const used = new Map<string, number>();
  for (const s of sequence) used.set(s, (used.get(s) ?? 0) + 1);
  return tokens.flatMap((t, i) => {
    const n = used.get(t) ?? 0;
    if (n > 0) { used.set(t, n - 1); return []; }
    return [i];
  });
}

/** A steady name for every word, equal words numbered in order: "и#0", "и#1". */
export function tokenKeys(words: string[]): string[] {
  const seen = new Map<string, number>();
  return words.map((w) => { const n = seen.get(w) ?? 0; seen.set(w, n + 1); return `${w}#${n}`; });
}

/**
 * Pair by tapping: a tile on the right belongs to one tile on the left, unless there are fewer
 * right tiles than left ones and some must be shared.
 */
export function tapPair(pairs: [number, number][], left: number, right: number, sizes: { left: number; right: number }): [number, number][] {
  return setPair(sizes.right < sizes.left ? pairs : pairs.filter(([, r]) => r !== right), left, right);
}
