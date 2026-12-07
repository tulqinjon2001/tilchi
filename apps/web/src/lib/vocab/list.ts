import type { CardRow } from "@/lib/offline/db";

export type WordStatus = "new" | "learning" | "known";
/** A word counts as learned once FSRS expects it to be remembered for three weeks. */
export const KNOWN_STABILITY_DAYS = 21;

export const cardFront = (c: CardRow) => c.word?.lemma ?? c.customFront ?? "";
export const cardBack = (c: CardRow) => c.word?.translation ?? c.customBack ?? "";

export const wordStatus = (c: Pick<CardRow, "state" | "stability">): WordStatus =>
  c.state === 0 ? "new" : c.state === 2 && c.stability >= KNOWN_STABILITY_DAYS ? "known" : "learning";

// Uzbek apostrophes come in many shapes; a search should not care.
const fold = (s: string) => s.normalize("NFC").toLocaleLowerCase().replace(/[’‘`ʻʼ]/g, "'").trim();

/** Alphabetical, filtered by status and by a search over both sides. */
export function listWords(cards: CardRow[], query: string, status: WordStatus | "all", locale: string): CardRow[] {
  const q = fold(query);
  return cards
    .filter((c) => (status === "all" || wordStatus(c) === status) && (!q || fold(cardFront(c)).includes(q) || fold(cardBack(c)).includes(q)))
    .sort((a, b) => cardFront(a).localeCompare(cardFront(b), locale) || a.id.localeCompare(b.id));
}
