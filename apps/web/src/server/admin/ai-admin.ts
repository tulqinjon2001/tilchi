import { prisma, type Prisma } from "@tilchi/db";
import { z } from "zod";
import { MAX_EVAL_CASES, parsePairs } from "@/lib/ai-text";
import { fail, ok, parseInput, type Result } from "./result";
import { isEditable, type Status } from "./status";

const LOCKED = "Nashr qilingan nashrni tahrirlab bo‘lmaydi, yangi versiya yarating";
const long = (max: number) => z.string().trim().min(1, "Majburiy maydon").max(max, "Juda uzun");

export const guideInput = z.object({
  goals: long(4000),
  grammarNotes: long(10000),
  scopeLimits: long(4000),
  mistakes: z.string().max(10000).default(""),
  answerKeys: z.string().max(30000),
});

async function editableLesson(lessonId: string): Promise<Result<void>> {
  const l = await prisma.lesson.findUnique({ where: { id: lessonId }, select: { chapter: { select: { edition: { select: { status: true } } } } } });
  if (!l) return fail("Dars topilmadi");
  return isEditable(l.chapter.edition.status as Status) ? ok(undefined) : fail(LOCKED);
}

export async function saveGuide(lessonId: string, input: unknown): Promise<Result> {
  const p = parseInput(guideInput, input);
  if (!p.ok) return p;
  let keys: unknown;
  try { keys = JSON.parse(p.data.answerKeys); } catch { return fail("Javob kalitlari: JSON noto‘g‘ri"); }
  if (keys === null || typeof keys !== "object" || Object.keys(keys as object).length === 0) return fail("Javob kalitlari bo‘sh bo‘lmasin");
  const m = parsePairs(p.data.mistakes);
  if (m.errors.length) return fail("Odatiy xatolar: " + m.errors[0]);
  const e = await editableLesson(lessonId);
  if (!e.ok) return e;
  const data = {
    goals: p.data.goals, grammarNotes: p.data.grammarNotes, scopeLimits: p.data.scopeLimits,
    commonMistakes: m.pairs.map(([mistake, explanation]) => ({ mistake, explanation })) as Prisma.InputJsonValue,
    answerKeys: keys as Prisma.InputJsonValue,
  };
  await prisma.lessonAiGuide.upsert({ where: { lessonId }, create: { lessonId, ...data }, update: data });
  return ok(undefined);
}

/** Add golden questions from "question => expected" lines. Duplicates (same question) are skipped. */
export async function addEvalCases(lessonId: string, text: string): Promise<Result<{ added: number; skipped: number }>> {
  const parsed = parsePairs(text);
  if (parsed.errors.length) return fail(parsed.errors.slice(0, 3).join("\n"));
  if (parsed.pairs.length === 0) return fail("Kamida bitta savol kiriting");
  const e = await editableLesson(lessonId);
  if (!e.ok) return e;
  const existing = await prisma.aiEvalCase.findMany({ where: { lessonId }, select: { question: true } });
  const have = new Set(existing.map((c) => c.question.trim().toLowerCase()));
  const fresh = parsed.pairs.filter(([q]) => !have.has(q.toLowerCase()) && have.add(q.toLowerCase()));
  if (existing.length + fresh.length > MAX_EVAL_CASES) return fail(`Oltin savollar ${MAX_EVAL_CASES} tadan oshmasin`);
  await prisma.aiEvalCase.createMany({ data: fresh.map(([question, expected]) => ({ lessonId, question, expected })) });
  return ok({ added: fresh.length, skipped: parsed.pairs.length - fresh.length });
}

const caseInput = z.object({ question: long(1000), expected: long(2000) });

/** Editing a question or its criterion invalidates its previous result. */
export async function updateEvalCase(id: string, input: unknown): Promise<Result> {
  const p = parseInput(caseInput, input);
  if (!p.ok) return p;
  const c = await prisma.aiEvalCase.findUnique({ where: { id }, select: { lessonId: true } });
  if (!c) return fail("Savol topilmadi");
  const e = await editableLesson(c.lessonId);
  if (!e.ok) return e;
  await prisma.aiEvalCase.update({ where: { id }, data: { ...p.data, lastPassed: null, lastRunAt: null } });
  return ok(undefined);
}

export async function deleteEvalCase(id: string): Promise<Result> {
  const c = await prisma.aiEvalCase.findUnique({ where: { id }, select: { lessonId: true } });
  if (!c) return fail("Savol topilmadi");
  const e = await editableLesson(c.lessonId);
  if (!e.ok) return e;
  await prisma.aiEvalCase.delete({ where: { id } });
  return ok(undefined);
}
