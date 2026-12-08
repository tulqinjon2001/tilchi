import { privatePayload, type ItemPrivate, type StepType } from "@tilchi/content-schema";
import { z } from "zod";
import { POS } from "../admin/schemas";
import type { Llm } from "./llm";
import { generated, toItem } from "./practice";
import { IMPORT_SYSTEM, importPrompt } from "./prompts";

const lessonSchema = z.object({
  title: z.string(),
  material: z.string(),
  explain: z.string(),
  grammar: z.array(z.object({ rule: z.string(), examples: z.array(z.object({ source: z.string(), uz: z.string() })) })),
  words: z.array(z.object({ lemma: z.string(), translation: z.string(), pos: z.enum(POS), example: z.string() })),
  speak: z.array(z.object({ prompt: z.string(), targetText: z.string() })),
  exercises: generated.shape.items,
  quiz: generated.shape.items,
});

export type ImportedWord = { lemma: string; translation: string; pos: (typeof POS)[number]; example: string };
export type ImportedLesson = {
  title: string;
  steps: { type: StepType; payload: unknown }[];
  words: ImportedWord[];
  /** Exercises and questions the model produced that did not hold together. */
  dropped: number;
};

/** Stress marks help a reader of the printed book but break answer checking and the dictionary. */
const unstressed = (s: string) => s.normalize("NFD").replace(/́/g, "").normalize("NFC").trim();

function build(raw: z.infer<typeof lessonSchema>): ImportedLesson {
  const steps: ImportedLesson["steps"] = [];
  const add = (type: StepType, payload: unknown) => {
    const valid = privatePayload[type].safeParse(payload);
    if (valid.success) steps.push({ type, payload: valid.data });
  };
  let dropped = 0;
  const items = (list: z.infer<typeof generated>["items"]) =>
    list.map(toItem).filter((i): i is ItemPrivate => {
      if (!i) dropped++;
      return i !== null;
    });

  add("material", { text: unstressed(raw.material) || undefined });
  add("explain", { markdown: raw.explain.trim() });
  for (const g of raw.grammar) {
    add("grammar", { rule: g.rule.trim(), examples: g.examples.map((e) => ({ source: unstressed(e.source), uz: e.uz.trim() })).filter((e) => e.source) });
  }
  for (const s of raw.speak) add("speak", { prompt: s.prompt.trim(), targetText: unstressed(s.targetText) });
  for (const item of items(raw.exercises)) add("exercise", { item });
  const quiz = items(raw.quiz);
  if (quiz.length) add("quiz", { items: quiz });

  const seen = new Set<string>();
  const words = raw.words
    .map((w) => ({ lemma: unstressed(w.lemma), translation: w.translation.trim(), pos: w.pos, example: unstressed(w.example) }))
    .filter((w) => w.lemma && w.translation && !seen.has(`${w.lemma}|${w.pos}`) && seen.add(`${w.lemma}|${w.pos}`));

  return { title: unstressed(raw.title), steps, words, dropped };
}

/** Models like to transliterate into Latin letters, which makes a Russian lesson useless. */
const ALPHABET: Record<string, RegExp> = { ru: /\p{Script=Cyrillic}/u };

export class WrongScript extends Error {
  constructor() { super("Model matnni boshqa alifboda yozdi, qayta urinib ko‘ring"); }
}

function checkScript(lesson: ImportedLesson, code: string): void {
  const own = ALPHABET[code];
  if (!own) return;
  const material = lesson.steps.find((s) => s.type === "material")?.payload as { text?: string } | undefined;
  const foreign = [material?.text ?? "", ...lesson.words.map((w) => w.lemma)].filter((t) => t && !own.test(t));
  if (foreign.length) throw new WrongScript();
}

/** A draft lesson read from a few textbook pages. Nothing is saved and an editor must check all of it. */
export async function readLesson(pdf: Uint8Array, language: { code: string; name: string }, llm: Llm): Promise<ImportedLesson> {
  const lesson = build(await llm.object({ system: IMPORT_SYSTEM, prompt: importPrompt(language.name), schema: lessonSchema, file: pdf }));
  checkScript(lesson, language.code);
  return lesson;
}
