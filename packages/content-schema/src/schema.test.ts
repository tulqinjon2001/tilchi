import { describe, expect, it } from "vitest";
import { gradeItem, toPublicPayload, parsePrivatePayload, itemPrivate } from "./index";

const choice = { kind: "choice", prompt: "I ___ a student", options: ["am", "is", "are"], answer: [0] };

describe("public views never leak answer keys", () => {
  it("exercise/choice", () => {
    const pub = toPublicPayload("exercise", { item: choice });
    expect(JSON.stringify(pub)).not.toContain("answer");
  });
  it("quiz with every kind", () => {
    const items = [
      choice,
      { kind: "fill", prompt: "He ___ tea", answers: ["drinks"] },
      { kind: "order", tokens: ["is", "She", "happy"], answer: ["She", "is", "happy"] },
      { kind: "match", left: ["a", "b"], right: ["x", "y"], pairs: [[0, 1], [1, 0]] },
      { kind: "translate", prompt: "Men talabaman", direction: "uz-target", answers: ["I am a student"] },
      { kind: "dictation", audioUrl: "a.mp3", answers: ["hello"] },
    ];
    const s = JSON.stringify(toPublicPayload("quiz", { items }));
    for (const k of ['"answer"', '"answers"', '"pairs"']) expect(s).not.toContain(k);
  });
  it("listen items are stripped too", () => {
    const s = JSON.stringify(toPublicPayload("listen", { audioUrl: "a.mp3", items: [choice] }));
    expect(s).not.toContain('"answer"');
  });
});

describe("validation", () => {
  it("rejects order answer not built from tokens", () => {
    expect(() => itemPrivate.parse({ kind: "order", tokens: ["a", "b"], answer: ["a", "c"] })).toThrow();
  });
  it("rejects match index out of range", () => {
    expect(() =>
      itemPrivate.parse({ kind: "match", left: ["a", "b"], right: ["x", "y"], pairs: [[0, 5], [1, 0]] }),
    ).toThrow();
  });
  it("rejects unknown payload shape", () => {
    expect(() => parsePrivatePayload("vocab", { wordIds: [] })).toThrow();
  });
});

describe("gradeItem", () => {
  it("choice, order-insensitive for selection", () => {
    const it = itemPrivate.parse({ ...choice, answer: [0, 2] });
    expect(gradeItem(it, { kind: "choice", selected: [2, 0] })).toBe(true);
    expect(gradeItem(it, { kind: "choice", selected: [0] })).toBe(false);
  });
  it("text normalisation and alternatives", () => {
    const it = itemPrivate.parse({ kind: "translate", prompt: "x", direction: "uz-target", answers: ["I am a student", "I'm a student"] });
    expect(gradeItem(it, { kind: "translate", text: "  i'm a Student. " })).toBe(true);
    expect(gradeItem(it, { kind: "translate", text: "he is" })).toBe(false);
  });
  it("kind mismatch is wrong", () => {
    expect(gradeItem(itemPrivate.parse(choice), { kind: "fill", text: "am" })).toBe(false);
  });
});

describe("stress marks", () => {
  it("do not count as a mistake, while accented letters stay different", () => {
    const item = itemPrivate.parse({ kind: "fill", prompt: "___", answers: ["приве\u0301т"] });
    expect(gradeItem(item, { kind: "fill", text: "Привет" })).toBe(true);
    const cafe = itemPrivate.parse({ kind: "fill", prompt: "___", answers: ["café"] });
    expect(gradeItem(cafe, { kind: "fill", text: "cafe" })).toBe(false);
  });
});
