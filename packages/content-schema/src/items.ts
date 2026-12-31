import { z } from "zod";

/**
 * Exercise/quiz items. Each kind has a PRIVATE schema (author view, with answer keys)
 * and a PUBLIC schema (client view, no keys). Public schemas are derived by omitting
 * key fields, and Zod's default strip behaviour guarantees keys never leak via parse().
 */
const text = z.string().min(1);

export const choiceItemPrivate = z.object({
  kind: z.literal("choice"),
  prompt: text,
  options: z.array(text).min(2),
  answer: z.array(z.number().int().min(0)).min(1), // indexes of correct options
});

export const fillItemPrivate = z.object({
  kind: z.literal("fill"),
  prompt: text, // contains "___"
  answers: z.array(text).min(1), // accepted answers
});

export const orderItemPrivate = z
  .object({
    kind: z.literal("order"),
    prompt: z.string().optional(),
    tokens: z.array(text).min(2), // shown to the learner (author supplies shuffled order)
    answer: z.array(text).min(2), // correct sequence
  })
  .refine(
    (v) => {
      const pool = [...v.tokens];
      return v.answer.every((t) => {
        const i = pool.indexOf(t);
        if (i < 0) return false;
        pool.splice(i, 1);
        return true;
      });
    },
    { message: "order.answer must be built from order.tokens" },
  );

export const matchItemPrivate = z
  .object({
    kind: z.literal("match"),
    prompt: z.string().optional(),
    left: z.array(text).min(2),
    right: z.array(text).min(2),
    pairs: z.array(z.tuple([z.number().int().min(0), z.number().int().min(0)])).min(2),
  })
  .refine((v) => v.pairs.every(([l, r]) => l < v.left.length && r < v.right.length), {
    message: "match.pairs index out of range",
  });

export const translateItemPrivate = z.object({
  kind: z.literal("translate"),
  prompt: text,
  direction: z.enum(["uz-target", "target-uz"]),
  answers: z.array(text).min(1),
});

export const dictationItemPrivate = z.object({
  kind: z.literal("dictation"),
  audioUrl: z.string().min(1),
  answers: z.array(text).min(1),
});

export const itemPrivate = z.union([
  choiceItemPrivate,
  fillItemPrivate,
  orderItemPrivate,
  matchItemPrivate,
  translateItemPrivate,
  dictationItemPrivate,
]);
export type ItemPrivate = z.infer<typeof itemPrivate>;

// ---- public views (answer keys omitted) ----
export const itemPublic = z.union([
  z.object({ kind: z.literal("choice"), prompt: text, options: z.array(text), multi: z.boolean() }),
  z.object({ kind: z.literal("fill"), prompt: text }),
  z.object({ kind: z.literal("order"), prompt: z.string().optional(), tokens: z.array(text) }),
  z.object({
    kind: z.literal("match"),
    prompt: z.string().optional(),
    left: z.array(text),
    right: z.array(text),
  }),
  z.object({ kind: z.literal("translate"), prompt: text, direction: z.enum(["uz-target", "target-uz"]) }),
  z.object({ kind: z.literal("dictation"), audioUrl: z.string() }),
]);
export type ItemPublic = z.infer<typeof itemPublic>;

export function itemToPublic(item: ItemPrivate): ItemPublic {
  if (item.kind === "choice") {
    const { kind, prompt, options, answer } = item;
    return { kind, prompt, options, multi: answer.length > 1 };
  }
  // The public union strips every key not declared on it (incl. answer/answers/pairs).
  return itemPublic.parse(item);
}

// ---- grading (server only) ----
// NFC first: letters such as é stay whole, so only loose stress marks (приве́т) are dropped.
const norm = (s: string) =>
  s.normalize("NFC").replace(/\u0301/g, "").toLowerCase().replace(/[’‘`ʻʼ]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?,;]+$/g, "").trim();

export type ItemAnswer =
  | { kind: "choice"; selected: number[] }
  | { kind: "fill" | "translate" | "dictation"; text: string }
  | { kind: "order"; sequence: string[] }
  | { kind: "match"; pairs: [number, number][] };

export function gradeItem(item: ItemPrivate, a: ItemAnswer): boolean {
  if (item.kind !== a.kind) return false;
  switch (item.kind) {
    case "choice": {
      const sel = [...new Set((a as { selected: number[] }).selected)].sort();
      const key = [...new Set(item.answer)].sort();
      return sel.length === key.length && sel.every((v, i) => v === key[i]);
    }
    case "fill":
    case "translate":
    case "dictation": {
      const t = norm((a as { text: string }).text);
      return item.answers.some((k) => norm(k) === t);
    }
    case "order": {
      const seq = (a as { sequence: string[] }).sequence;
      return seq.length === item.answer.length && seq.every((t, i) => norm(t) === norm(item.answer[i]!));
    }
    case "match": {
      const got = (a as { pairs: [number, number][] }).pairs.map(([l, r]) => `${l}:${r}`).sort();
      const key = item.pairs.map(([l, r]) => `${l}:${r}`).sort();
      return got.length === key.length && got.every((v, i) => v === key[i]);
    }
  }
}

// ---- learner answers (validated at the sync boundary, graded by gradeItem) ----
export const itemAnswer = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("choice"), selected: z.array(z.number().int().min(0)).max(20) }),
  z.object({ kind: z.literal("fill"), text: z.string().max(1000) }),
  z.object({ kind: z.literal("translate"), text: z.string().max(1000) }),
  z.object({ kind: z.literal("dictation"), text: z.string().max(1000) }),
  z.object({ kind: z.literal("order"), sequence: z.array(z.string().max(200)).max(50) }),
  z.object({
    kind: z.literal("match"),
    pairs: z.array(z.tuple([z.number().int().min(0), z.number().int().min(0)])).max(50),
  }),
]);
