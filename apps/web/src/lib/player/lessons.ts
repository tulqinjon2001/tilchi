import type { EditionContent, OfflineLesson } from "@/lib/content-types";
import type { LessonProgressRow } from "@/lib/offline/db";

export type LessonState = "done" | "open" | "locked";

/** Display only: unlock and completion are decided by the server. */
export const lessonState = (p: LessonProgressRow | undefined): LessonState =>
  p?.completedAt ? "done" : p?.unlockedAt ? "open" : "locked";

/** Book order: chapter order, then lesson order within the chapter. */
export function orderedLessons(c: Pick<EditionContent, "chapters" | "lessons">): OfflineLesson[] {
  return [...c.chapters].sort((a, b) => a.order - b.order).flatMap((ch) =>
    c.lessons.filter((l) => l.chapterId === ch.id).sort((a, b) => a.order - b.order),
  );
}

/** The requested lesson, else the one to continue: first open and unfinished, else the last finished. */
export function pickLesson(
  lessons: OfflineLesson[],
  progress: Map<string, LessonProgressRow>,
  wanted?: string | null,
): OfflineLesson | undefined {
  return (
    lessons.find((l) => l.id === wanted) ??
    lessons.find((l) => lessonState(progress.get(l.id)) === "open") ??
    [...lessons].reverse().find((l) => lessonState(progress.get(l.id)) === "done") ??
    lessons[0]
  );
}
