import { prisma } from "@tilchi/db";
import { toPublicPayload, type StepType } from "@tilchi/content-schema";
import { isEditable, type Status } from "../admin/status";

export type LessonContext = {
  lessonId: string; title: string; editable: boolean;
  book: string; language: { code: string; name: string };
  words: { lemma: string; pos: string | null; translation: string; example: string | null }[];
  /** `text` carries answer keys (authoring only); `open` is safe to show a learner. */
  steps: { type: StepType; text: string; open: string }[];
  guide: { goals: string; grammarNotes: string; commonMistakes: unknown; answerKeys: unknown; scopeLimits: string } | null;
};

type Item = { kind: string; prompt?: string; options?: string[]; answer?: unknown; answers?: string[]; tokens?: string[]; left?: string[]; right?: string[]; pairs?: number[][] };
const item = (i: Item) => {
  const parts = [i.tokens?.join(" / "), i.left?.join(" | "), i.right?.join(" | ")].filter(Boolean).join(" ; ");
  const body = i.answers ? `javob: ${i.answers.join(" / ")}` : i.answer !== undefined ? `to‘g‘ri: ${JSON.stringify(i.answer)}` : i.pairs ? `juftliklar: ${JSON.stringify(i.pairs)}` : "";
  return `- [${i.kind}] ${i.prompt ?? ""} ${i.options ? `(${i.options.join(" | ")})` : parts} ${body}`.trim();
};

/** Plain-text rendering of a step, including answer keys: for the author-side AI only, never sent to learners. */
export function stepText(type: StepType, p: Record<string, any>): string {
  switch (type) {
    case "material": return [p.text, p.pageRef && `(kitob sahifasi ${p.pageRef})`].filter(Boolean).join(" ");
    case "explain": return String(p.markdown ?? "");
    case "grammar": return [p.rule, ...(p.examples ?? []).map((e: any) => `${e.source}${e.uz ? ` = ${e.uz}` : ""}`), p.table && JSON.stringify(p.table)].filter(Boolean).join("\n");
    case "vocab": return "";
    case "speak": return `${p.prompt} — ${p.targetText}`;
    case "listen": return [p.transcript, ...(p.items ?? []).map(item)].filter(Boolean).join("\n");
    case "exercise": return item(p.item ?? {});
    case "quiz": return (p.items ?? []).map(item).join("\n");
  }
}

/** The step as the learner sees it. The quiz stays out entirely; broken payloads add nothing. */
export function openStepText(type: StepType, payload: unknown): string {
  if (type === "quiz") return "";
  try {
    return stepText(type, toPublicPayload(type, payload) as Record<string, any>);
  } catch {
    return "";
  }
}

export async function loadLessonContext(lessonId: string): Promise<LessonContext | null> {
  const l = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      steps: { orderBy: { order: "asc" } },
      aiGuide: true,
      words: { include: { word: true }, orderBy: { word: { lemma: "asc" } } },
      chapter: { include: { edition: { include: { book: { include: { language: true } } } } } },
    },
  });
  if (!l) return null;
  const e = l.chapter.edition;
  return {
    lessonId, title: l.title, editable: isEditable(e.status as Status),
    book: e.book.title, language: { code: e.book.language.code, name: e.book.language.name },
    words: l.words.map((w) => ({ lemma: w.word.lemma, pos: w.word.pos, translation: w.word.translation, example: w.word.example })),
    steps: l.steps.map((s) => ({
      type: s.type as StepType,
      text: stepText(s.type as StepType, s.payload as Record<string, any>),
      open: openStepText(s.type as StepType, s.payload),
    })),
    guide: l.aiGuide ? { goals: l.aiGuide.goals, grammarNotes: l.aiGuide.grammarNotes, commonMistakes: l.aiGuide.commonMistakes, answerKeys: l.aiGuide.answerKeys, scopeLimits: l.aiGuide.scopeLimits } : null,
  };
}
