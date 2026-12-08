/**
 * What to read aloud from a conversation reply: everything except the correction line, which is in
 * Uzbek and would be mangled by the learning language's voice. Markdown marks are dropped too.
 */
export const spokenPart = (reply: string): string =>
  reply
    .split("\n")
    .filter((line) => !/^[\s*_>-]*Tuzatish\b/i.test(line))
    .join("\n")
    .replace(/[*_`#]/g, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
