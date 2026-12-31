export type DialogLine = { who: string; text: string };

/** A text written as "Name: words" on every line (two at least) is a conversation; anything else is not. */
export function parseDialog(text: string): DialogLine[] | null {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return null;
  const out: DialogLine[] = [];
  for (const line of lines) {
    const m = /^(\p{Lu}[^:.!?]{0,39}):\s+(\S.*)$/u.exec(line);
    if (!m) return null;
    out.push({ who: m[1]!, text: m[2]! });
  }
  return out;
}

const STRESS = /\u0301/g;
/** Without stress marks, which some voices read out. */
export const spoken = (text: string) => text.replace(STRESS, "");

/** Which word (split by spaces) is at this position of the spoken text. */
export function wordAt(text: string, at: number): number {
  return spoken(text).slice(0, at + 1).trimStart().split(/\s+/).length - 1;
}
