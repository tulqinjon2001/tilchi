import { describe, expect, it } from "vitest";
import { moveChapter, moveLesson, nudgeChapter, nudgeLesson, type Layout } from "./layout";

const base = (): Layout => [
  { chapterId: "A", lessonIds: ["a1", "a2", "a3"] },
  { chapterId: "B", lessonIds: ["b1"] },
  { chapterId: "C", lessonIds: [] },
];
const flat = (l: Layout) => l.flatMap((c) => c.lessonIds).sort();

describe("moveLesson", () => {
  it("reorders inside a chapter", () => {
    expect(moveLesson(base(), "a1", "A", 2)[0]!.lessonIds).toEqual(["a2", "a3", "a1"]);
    expect(moveLesson(base(), "a3", "A", 0)[0]!.lessonIds).toEqual(["a3", "a1", "a2"]);
  });
  it("moves across chapters, including into an empty one", () => {
    const l = moveLesson(base(), "a2", "B", 0);
    expect(l[0]!.lessonIds).toEqual(["a1", "a3"]);
    expect(l[1]!.lessonIds).toEqual(["a2", "b1"]);
    expect(moveLesson(base(), "b1", "C", 0)[2]!.lessonIds).toEqual(["b1"]);
  });
  it("clamps out-of-range indexes", () => {
    expect(moveLesson(base(), "a1", "B", 99)[1]!.lessonIds).toEqual(["b1", "a1"]);
    expect(moveLesson(base(), "a1", "B", -5)[1]!.lessonIds).toEqual(["a1", "b1"]);
  });
  it("never loses or duplicates a lesson", () => {
    for (const [id, to, at] of [["a1", "C", 0], ["b1", "A", 1], ["a3", "A", 0], ["a2", "B", 1]] as const)
      expect(flat(moveLesson(base(), id, to, at))).toEqual(flat(base()));
  });
  it("unknown lesson or chapter is a no-op", () => {
    expect(moveLesson(base(), "zzz", "A", 0)).toEqual(base());
    expect(moveLesson(base(), "a1", "ZZZ", 0)).toEqual(base());
  });
  it("does not mutate its input", () => {
    const l = base(); moveLesson(l, "a1", "B", 0); expect(l).toEqual(base());
  });
});

describe("moveChapter / nudge", () => {
  it("moves a chapter with its lessons", () => {
    const l = moveChapter(base(), "A", 2);
    expect(l.map((c) => c.chapterId)).toEqual(["B", "C", "A"]);
    expect(l[2]!.lessonIds).toEqual(["a1", "a2", "a3"]);
  });
  it("nudges stop at the edges", () => {
    expect(nudgeChapter(base(), "A", -1)).toEqual(base());
    expect(nudgeChapter(base(), "C", 1)).toEqual(base());
    expect(nudgeChapter(base(), "B", -1).map((c) => c.chapterId)).toEqual(["B", "A", "C"]);
    expect(nudgeLesson(base(), "a1", -1)).toEqual(base());
    expect(nudgeLesson(base(), "a3", 1)).toEqual(base());
    expect(nudgeLesson(base(), "a2", 1)[0]!.lessonIds).toEqual(["a1", "a3", "a2"]);
    expect(nudgeLesson(base(), "b1", 1)).toEqual(base()); // single lesson: stays in its chapter
  });
});
