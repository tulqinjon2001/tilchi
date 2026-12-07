import { describe, expect, it } from "vitest";
import type { CardRow } from "@/lib/offline/db";
import { listWords, wordStatus } from "./list";

const card = (front: string, back: string, state = 0, stability = 0): CardRow => ({
  id: front, learnerId: "l", wordId: null, customFront: front, customBack: back, source: "manual",
  state, stability, difficulty: 0, due: "", reps: 0, lapses: 0, lastReview: null, updatedAt: "",
});

describe("vocabulary list", () => {
  const cards = [card("zebra", "zebra", 2, 40), card("apple", "olma", 1, 1), card("book", "kitob"), card("teacher", "oʻqituvchi", 2, 3)];

  it("derives a word's status from its schedule", () => {
    expect(cards.map(wordStatus)).toEqual(["known", "learning", "new", "learning"]);
  });

  it("sorts, filters by status and searches both sides", () => {
    expect(listWords(cards, "", "all", "en").map((c) => c.id)).toEqual(["apple", "book", "teacher", "zebra"]);
    expect(listWords(cards, "", "learning", "en").map((c) => c.id)).toEqual(["apple", "teacher"]);
    expect(listWords(cards, "OLMA", "all", "en").map((c) => c.id)).toEqual(["apple"]);
    expect(listWords(cards, "o'qit", "all", "en").map((c) => c.id)).toEqual(["teacher"]);
    expect(listWords(cards, "olma", "new", "en")).toEqual([]);
  });
});
