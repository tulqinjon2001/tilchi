/** How close what was heard is to the sentence the learner had to say. */
export const PASS_SCORE = 0.8;

export type SpeechResult = {
  heard: string;
  /** 0..1 */
  score: number;
  passed: boolean;
  /** The target sentence word by word, in its own spelling. */
  words: { text: string; ok: boolean }[];
};

/** Case, punctuation, apostrophe shapes and ё/е are not pronunciation mistakes. */
const tokens = (s: string): string[] =>
  s.normalize("NFC").toLowerCase().replace(/ё/g, "е").replace(/[’‘`ʻʼ]/g, "'")
    .split(/[^\p{L}\p{M}\p{N}']+/u).map((t) => t.replace(/^'+|'+$/g, "")).filter(Boolean);

export function compareSpeech(target: string, heard: string): SpeechResult {
  const shown = target.split(/\s+/).filter(Boolean);
  const want = shown.flatMap((w, owner) => tokens(w).map((t) => ({ t, owner })));
  const got = tokens(heard);

  // Longest common subsequence: a skipped or extra word does not spoil the words after it.
  const lcs = Array.from({ length: want.length + 1 }, () => new Array<number>(got.length + 1).fill(0));
  for (let i = want.length - 1; i >= 0; i--) {
    for (let j = got.length - 1; j >= 0; j--) {
      lcs[i]![j] = want[i]!.t === got[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
    }
  }
  const missed = new Set(want.map((w) => w.owner));
  const partly = new Set<number>();
  for (let i = 0, j = 0; i < want.length; ) {
    if (j < got.length && want[i]!.t === got[j]) { missed.delete(want[i]!.owner); i++; j++; }
    else if (j < got.length && lcs[i]![j + 1]! >= lcs[i + 1]![j]!) j++;
    else { partly.add(want[i]!.owner); i++; }
  }

  const matched = lcs[0]![0]!;
  // Dividing by the longer side means extra words cost too.
  const score = want.length ? matched / Math.max(want.length, got.length) : 0;
  return {
    heard: heard.trim(),
    score,
    passed: score >= PASS_SCORE,
    words: shown.map((text, i) => ({ text, ok: !tokens(text).length || (!missed.has(i) && !partly.has(i)) })),
  };
}
