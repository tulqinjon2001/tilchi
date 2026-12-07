import { describe, expect, it } from "vitest";
import type { ItemPublic } from "@tilchi/content-schema";
import type { LessonProgressRow } from "@/lib/offline/db";
import { emptyAnswer, freeTokens, isComplete, setPair, toggleChoice } from "./answers";
import { orderedLessons, pickLesson } from "./lessons";

describe("answers", () => {
  const order: ItemPublic = { kind: "order", tokens: ["the", "cat", "the"] };
  const match: ItemPublic = { kind: "match", left: ["a", "b"], right: ["x", "y"] };

  it("is complete only when every part is answered", () => {
    expect(isComplete({ kind: "fill", prompt: "p" }, { kind: "fill", text: "  " })).toBe(false);
    expect(isComplete(order, emptyAnswer(order))).toBe(false);
    expect(isComplete(order, { kind: "order", sequence: ["the", "cat", "the"] })).toBe(true);
    expect(isComplete(match, { kind: "match", pairs: setPair([], 0, 1) })).toBe(false);
    expect(isComplete(match, { kind: "match", pairs: setPair(setPair([], 1, 0), 0, 1) })).toBe(true);
  });

  it("toggles choices and re-pairs a match", () => {
    expect(toggleChoice([0], 1, false)).toEqual([1]);
    expect(toggleChoice([2], 0, true)).toEqual([0, 2]);
    expect(toggleChoice([0, 2], 2, true)).toEqual([0]);
    expect(setPair([[0, 1]], 0, 0)).toEqual([[0, 0]]);
    expect(setPair([[0, 1]], 0, null)).toEqual([]);
  });

  it("keeps equal words as separate tokens", () => {
    expect(freeTokens(["the", "cat", "the"], ["the"])).toEqual([1, 2]);
    expect(freeTokens(["the", "cat", "the"], ["the", "the", "cat"])).toEqual([]);
  });
});

describe("lessons", () => {
  const lesson = (id: string, chapterId: string, order: number) =>
    ({ id, chapterId, order, title: id, slug: id, pageRef: null, passScore: 0.7, xpReward: 1, wordIds: [], steps: [] });
  const all = orderedLessons({
    chapters: [{ id: "c2", order: 2, title: "2" }, { id: "c1", order: 1, title: "1" }],
    lessons: [lesson("c", "c2", 1), lesson("b", "c1", 2), lesson("a", "c1", 1)],
  });
  const row = (done: boolean) => ({ unlockedAt: "x", completedAt: done ? "x" : null }) as LessonProgressRow;

  it("follows book order", () => expect(all.map((l) => l.id)).toEqual(["a", "b", "c"]));

  it("picks the requested lesson, else the one to continue", () => {
    const progress = new Map([["a", row(true)], ["b", row(false)]]);
    expect(pickLesson(all, progress, "a")!.id).toBe("a");
    expect(pickLesson(all, progress, "zzz")!.id).toBe("b");
    expect(pickLesson(all, new Map([["a", row(true)]]))!.id).toBe("a");
    expect(pickLesson(all, new Map())!.id).toBe("a");
  });
});
