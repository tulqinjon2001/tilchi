import { describe, expect, it } from "vitest";
import { nextStep, recommend, type BankEntry, type Given } from "./placement";

const bank = (counts: Record<string, number>): BankEntry[] =>
  Object.entries(counts).flatMap(([level, n]) => Array.from({ length: n }, (_, i) => ({ id: `${level}-${i}`, level })));

/** Play a whole test: `knows` decides each answer from the question's level. */
function play(entries: BankEntry[], knows: (level: string) => boolean, seed = "seed-0001") {
  const history: Given[] = [];
  const levels: string[] = [];
  for (let i = 0; i < 20; i++) {
    const step = nextStep(entries, history, seed);
    if (step.kind !== "ask") return { step, levels, history };
    const level = entries.find((q) => q.id === step.id)!.level;
    levels.push(level);
    history.push({ id: step.id, correct: knows(level) });
  }
  throw new Error("test never ends");
}

const full = bank({ A0: 5, A1: 5, A2: 5, B1: 5, B2: 5 });
const upTo = (top: string) => (level: string) => ["A0", "A1", "A2", "B1", "B2"].indexOf(level) <= ["A0", "A1", "A2", "B1", "B2"].indexOf(top);

describe("placement algorithm", () => {
  it.each(["A0", "A1", "A2", "B1", "B2"])("finds the level of someone who knows up to %s", (top) => {
    expect(play(full, upTo(top)).step).toEqual({ kind: "done", level: top });
  });

  it("starts at A1 and stops a block as soon as it is decided", () => {
    const { levels } = play(full, upTo("A2"));
    expect(levels).toEqual(["A1", "A1", "A2", "A2", "B1", "B1"]);
  });

  it("gives A0 to someone who knows nothing", () => {
    const { step, levels } = play(full, () => false);
    expect(step).toEqual({ kind: "done", level: "A0" });
    expect(levels).toEqual(["A1", "A1", "A0", "A0"]);
  });

  it("never asks a question twice and skips empty levels", () => {
    const { step, history } = play(bank({ A0: 1, B1: 2 }), () => true);
    expect(step).toEqual({ kind: "done", level: "B1" });
    expect(new Set(history.map((h) => h.id)).size).toBe(history.length);
  });

  it("varies the questions by seed but replays the same seed identically", () => {
    const first = (seed: string) => nextStep(full, [], seed);
    expect(first("seed-0001")).toEqual(first("seed-0001"));
    expect(new Set(Array.from({ length: 20 }, (_, i) => JSON.stringify(first(`seed-${i}`)))).size).toBeGreaterThan(1);
  });

  it("rejects a history it did not ask for", () => {
    expect(nextStep(full, [{ id: "B2-0", correct: true }], "seed-0001")).toEqual({ kind: "invalid" });
    const { history } = play(full, () => true);
    expect(nextStep(full, [...history, history[0]!], "seed-0001")).toEqual({ kind: "invalid" });
    expect(nextStep([], [], "seed-0001")).toEqual({ kind: "invalid" });
  });
});

describe("book recommendation", () => {
  const books = [{ levelFrom: "A0", levelTo: "A1" }, { levelFrom: "B1", levelTo: "B2" }];
  it("prefers books covering the level, then harder, then easier ones", () => {
    expect(recommend(books, "A1")).toEqual([books[0]]);
    expect(recommend(books, "A2")).toEqual([books[1]]);
    expect(recommend([books[0]!], "B2")).toEqual([books[0]]);
    expect(recommend([], "A0")).toEqual([]);
  });
});
