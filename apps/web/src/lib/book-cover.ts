/** Covers for books without a picture: always the same one for the same title. */
export const COVERS = [
  { cover: "#fff7e8", ink: "#065e67", art: "bubble" },
  { cover: "#e2572b", ink: "#ffffff", art: "sun" },
  { cover: "#0b3d6b", ink: "#ffffff", art: "waves" },
  { cover: "#f2a93b", ink: "#3b2503", art: "arch" },
  { cover: "#6a51a4", ink: "#ffffff", art: "shapes" },
  { cover: "#14665a", ink: "#ffffff", art: "bars" },
] as const;

export function coverOf(title: string) {
  let h = 0;
  for (const ch of title) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return COVERS[h % COVERS.length]!;
}

const SAMPLE: Record<string, string> = { ru: "Я", en: "A" };

/** The big letter: the title's first one when it is in the book's own script, else a letter of that language. */
export function coverLetter(title: string, lang: string): string {
  const first = title.match(/\p{L}/u)?.[0]?.toUpperCase();
  const own = first && (lang === "ru" ? /\p{Script=Cyrillic}/u : /\p{Script=Latin}/u).test(first);
  return own ? first : (SAMPLE[lang] ?? first ?? "A");
}
