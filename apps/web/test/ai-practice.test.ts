import { describe, expect, it, vi } from "vitest";
import type { Llm } from "@/server/ai/llm";
import { checkPractice, newPractice, toItem } from "@/server/ai/practice";
import { makeWorld } from "./fixtures";

const entries = [
  { kind: "choice", prompt: "Salom?", options: ["Hello", "Bye", "Cat"], answers: ["Hello"] },
  { kind: "fill", prompt: "I ___ Ali.", answers: ["am"] },
  { kind: "translate", prompt: "Xayr", answers: ["Goodbye", "Bye"] },
  { kind: "order", prompt: "Mening ismim Ali", answers: ["My name is Ali."] },
  { kind: "choice", prompt: "broken", options: ["a", "b"], answers: ["c"] },
] as const;

const llm = (items: unknown): Llm => ({ text: async () => "", object: async () => ({ items }) as never });
const at = (w: Awaited<ReturnType<typeof makeWorld>>, lessonId = w.lesson1.id) => ({ enrollmentId: w.enrollment.id, lessonId });

describe("AI practice", () => {
  it("drops entries that do not hold together", () => {
    expect(toItem({ kind: "choice", prompt: "p", options: ["a", "a"], answers: ["a"] })).toBeNull();
    expect(toItem({ kind: "fill", prompt: "no gap", answers: ["x"] })).toBeNull();
    expect(toItem({ kind: "order", prompt: "p", answers: ["two words"] })).toBeNull();
    expect(toItem({ kind: "translate", prompt: "p", answers: ["  "] })).toBeNull();
    expect(toItem({ kind: "fill", prompt: "___ (Xayr), пока!", answers: ["пока"] })).toBeNull();
    expect(toItem({ kind: "translate", prompt: "Hello", answers: ["hello"] })).toBeNull();
    expect(toItem({ kind: "fill", prompt: "He is ___ and she is happy.", answers: ["is"] })).not.toBeNull();
    const order = toItem({ kind: "order", prompt: "p", answers: ["one two three"] });
    expect(order?.kind === "order" && order.tokens.join(" ")).not.toBe("one two three");
  });

  it("sends no keys, grades on the server and then shows the answer", async () => {
    const w = await makeWorld();
    const r = await newPractice(w.profile.id, at(w), llm(entries));
    if (!r.ok) throw new Error(r.error);
    expect(r.data.items.map((i) => i.kind)).toEqual(["choice", "fill", "translate", "order"]);
    expect(JSON.stringify(r.data)).not.toMatch(/"answers?"|Goodbye/);

    const check = (itemIndex: number, answer: unknown) => checkPractice(w.profile.id, { setId: r.data.setId, itemIndex, answer });
    expect(await check(1, { kind: "fill", text: "AM" })).toEqual({ ok: true, data: { correct: true, solution: "am" } });
    expect(await check(2, { kind: "translate", text: "bye!" })).toMatchObject({ data: { correct: true } });
    expect(await check(3, { kind: "order", sequence: ["Ali", "My", "name", "is"] })).toEqual({ ok: true, data: { correct: false, solution: "My name is Ali" } });
    expect(await check(4, { kind: "fill", text: "x" })).toEqual({ ok: false, error: "not_allowed" });
    expect(await checkPractice(w.other.id, { setId: r.data.setId, itemIndex: 0, answer: { kind: "choice", selected: [0] } })).toEqual({ ok: false, error: "not_allowed" });
  });

  it("refuses locked lessons and reports a useless or failed generation", async () => {
    const w = await makeWorld();
    expect(await newPractice(w.profile.id, at(w, w.lesson2.id), llm(entries))).toEqual({ ok: false, error: "not_allowed" });
    expect(await newPractice(w.profile.id, at(w), llm([]))).toEqual({ ok: false, error: "ai_failed" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const down: Llm = { text: async () => "", object: async () => { throw new Error("503"); } };
    expect(await newPractice(w.profile.id, at(w), down)).toEqual({ ok: false, error: "ai_failed" });
    vi.restoreAllMocks();
  });
});
