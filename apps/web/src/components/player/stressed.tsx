/**
 * Text whose Russian words may carry stress marks (приве́т). The lesson font puts the mark beside
 * the vowel, so only those words are set in a font that places it correctly.
 */
export function Stressed({ text }: { text: string }) {
  if (!text.includes("\u0301")) return text;
  return text.split(/([\p{L}\u0301-]*\u0301[\p{L}\u0301-]*)/u).map((part, i) =>
    i % 2 ? <span key={i} className="font-stress">{part}</span> : part);
}
