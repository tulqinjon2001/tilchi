import { z } from "zod";
import { itemPrivate, itemPublic, itemToPublic, type ItemPublic } from "./items";

const text = z.string().min(1);

const media = z.object({ url: text, alt: z.string().optional() });

// ---- payloads that contain no secrets (same for public/private) ----
export const materialPayload = z.object({
  text: z.string().optional(),
  images: z.array(media).default([]),
  audioUrl: z.string().optional(),
  pageRef: z.string().optional(),
});
export const explainPayload = z.object({
  markdown: text, // Uzbek explanation
  offTextbook: z.boolean().default(false), // flagged as "darslikdan tashqari"
});
export const vocabPayload = z.object({ wordIds: z.array(text).min(1) });
export const grammarPayload = z.object({
  rule: text,
  table: z.object({ head: z.array(text), rows: z.array(z.array(text)) }).optional(),
  examples: z.array(z.object({ source: text, uz: z.string().optional() })).default([]),
});
export const listenPayload = z.object({
  audioUrl: text,
  transcript: z.string().optional(),
  items: z.array(itemPublic).default([]),
});
export const speakPayload = z.object({
  prompt: text,
  targetText: text,
  audioUrl: z.string().optional(),
});

// listen items carry answer keys in private form
const listenPrivate = listenPayload.extend({ items: z.array(itemPrivate).default([]) });

export const exercisePrivate = z.object({ item: itemPrivate });
export const quizPrivate = z.object({
  items: z.array(itemPrivate).min(1),
});

export const stepTypes = [
  "material",
  "explain",
  "vocab",
  "grammar",
  "listen",
  "speak",
  "exercise",
  "quiz",
] as const;
export type StepType = (typeof stepTypes)[number];

/** Private (authoring / server) schemas, keyed by LessonStep.type. */
export const privatePayload = {
  material: materialPayload,
  explain: explainPayload,
  vocab: vocabPayload,
  grammar: grammarPayload,
  listen: listenPrivate,
  speak: speakPayload,
  exercise: exercisePrivate,
  quiz: quizPrivate,
} as const;

/** Public (client) schemas. */
export const publicPayload = {
  material: materialPayload,
  explain: explainPayload,
  vocab: vocabPayload,
  grammar: grammarPayload,
  listen: listenPayload,
  speak: speakPayload,
  exercise: z.object({ item: itemPublic }),
  quiz: z.object({ items: z.array(itemPublic).min(1) }),
} as const;

export function parsePrivatePayload(type: StepType, payload: unknown) {
  return privatePayload[type].parse(payload);
}

/** Validate an authored payload and return the client-safe version. */
export function toPublicPayload(type: StepType, payload: unknown): unknown {
  const p = privatePayload[type].parse(payload) as Record<string, any>;
  switch (type) {
    case "exercise":
      return { item: itemToPublic(p.item) };
    case "quiz":
      return { items: (p.items as any[]).map(itemToPublic) };
    case "listen":
      return { ...p, items: (p.items as any[]).map(itemToPublic) as ItemPublic[] };
    default:
      return publicPayload[type].parse(p);
  }
}
