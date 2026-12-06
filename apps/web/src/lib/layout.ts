/**
 * Pure helpers for the drag-and-drop structure editor: given the current layout, produce the new
 * one. The browser applies these optimistically and sends the result to the server, which validates it.
 */
export type Layout = { chapterId: string; lessonIds: string[] }[];

/** Move a lesson to `toIndex` of `toChapterId` (index counted after the lesson is removed). */
export function moveLesson(layout: Layout, lessonId: string, toChapterId: string, toIndex: number): Layout {
  if (!layout.some((c) => c.chapterId === toChapterId)) return layout;
  const without = layout.map((c) => ({ ...c, lessonIds: c.lessonIds.filter((id) => id !== lessonId) }));
  if (without.every((c, i) => c.lessonIds.length === layout[i]!.lessonIds.length)) return layout; // lesson not found
  return without.map((c) => {
    if (c.chapterId !== toChapterId) return c;
    const at = Math.max(0, Math.min(toIndex, c.lessonIds.length));
    return { ...c, lessonIds: [...c.lessonIds.slice(0, at), lessonId, ...c.lessonIds.slice(at)] };
  });
}

/** Move a chapter (with its lessons) to `toIndex` (counted after the chapter is removed). */
export function moveChapter(layout: Layout, chapterId: string, toIndex: number): Layout {
  const from = layout.findIndex((c) => c.chapterId === chapterId);
  if (from < 0) return layout;
  const rest = layout.filter((c) => c.chapterId !== chapterId);
  const at = Math.max(0, Math.min(toIndex, rest.length));
  return [...rest.slice(0, at), layout[from]!, ...rest.slice(at)];
}

/** Move one step up (-1) or down (+1) inside the same chapter. */
export function nudgeLesson(layout: Layout, lessonId: string, delta: -1 | 1): Layout {
  const ch = layout.find((c) => c.lessonIds.includes(lessonId));
  if (!ch) return layout;
  const i = ch.lessonIds.indexOf(lessonId);
  const j = i + delta;
  if (j < 0 || j >= ch.lessonIds.length) return layout;
  return moveLesson(layout, lessonId, ch.chapterId, j);
}

export function nudgeChapter(layout: Layout, chapterId: string, delta: -1 | 1): Layout {
  const i = layout.findIndex((c) => c.chapterId === chapterId);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= layout.length) return layout;
  return moveChapter(layout, chapterId, j);
}
