import type { StepType } from "@tilchi/content-schema";

/**
 * A whole edition as the learner's device stores it for offline use. Step payloads are the PUBLIC
 * versions: answer keys never leave the server (quizzes are graded there when the device syncs).
 */
export type OfflineWord = { id: string; lemma: string; pos: string | null; translation: string; example: string | null; audioUrl: string | null };
export type OfflineLesson = {
  id: string; chapterId: string; order: number; title: string; slug: string; pageRef: string | null; passScore: number; xpReward: number;
  wordIds: string[];
  steps: { id: string; order: number; type: StepType; payload: unknown }[];
};
export type EditionContent = {
  editionId: string; version: number; etag: string; name: string; bookTitle: string; languageCode: string;
  chapters: { id: string; order: number; title: string }[];
  lessons: OfflineLesson[];
  words: OfflineWord[];
};

const isMedia = (u: unknown): u is string => typeof u === "string" && (u.startsWith("/api/media/") || u.startsWith("https://"));

/** Every audio file the edition needs, de-duplicated. */
export function collectAudio(c: Pick<EditionContent, "lessons" | "words">): string[] {
  const out = new Set<string>();
  const add = (u: unknown) => { if (isMedia(u)) out.add(u); };
  for (const w of c.words) add(w.audioUrl);
  const items = (p: any): any[] => [p?.item, ...(p?.items ?? [])].filter(Boolean);
  for (const l of c.lessons)
    for (const s of l.steps) {
      const p = s.payload as Record<string, any>;
      if (s.type === "material" || s.type === "listen" || s.type === "speak") add(p?.audioUrl);
      for (const it of items(p)) if (it.kind === "dictation") add(it.audioUrl);
    }
  return [...out];
}
