import { prisma } from "@tilchi/db";
import { z } from "zod";
import { fail, ok, type Result } from "../admin/result";
import { loadLessonContext } from "./context";
import type { Llm } from "./llm";
import { JUDGE_SYSTEM, buildTutorSystem, judgePrompt } from "./prompts";

const verdict = z.object({ pass: z.boolean(), reason: z.string() });

export type CaseResult = { id: string; question: string; expected: string; answer?: string; pass?: boolean; reason?: string; error?: string };
export type EvalSummary = { total: number; passed: number; failed: number; errors: number; rate: number };

async function pool<T, R>(items: T[], size: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]!); }
  }));
  return out;
}

/**
 * Ask the tutor every golden question and have a judge model grade the answers. Results are stored
 * on the cases with the time the run STARTED: if the editor changes the lesson or guide while it
 * runs, that edit is newer than the run and the evaluation correctly counts as stale.
 * A case whose model call fails keeps its previous result, so a flaky network can't pass a lesson.
 */
export async function runEval(lessonId: string, llm: Llm, opts: { concurrency?: number } = {}): Promise<Result<{ summary: EvalSummary; results: CaseResult[] }>> {
  const clock = new Date();
  const ctx = await loadLessonContext(lessonId);
  if (!ctx) return fail("Dars topilmadi");
  if (!ctx.editable) return fail("Nashr qilingan nashrda sinov o‘tkazib bo‘lmaydi");
  if (!ctx.guide) return fail("Avval AI qo‘llanmani saqlang");
  // Run time = the later of now and the content timestamps we are about to test. Prisma stamps updatedAt in
  // its own engine, whose clock can be a few ms ahead of Node's, which would make a fresh run look stale.
  const stamps = await prisma.lesson.findUnique({ where: { id: lessonId }, select: { updatedAt: true, aiGuide: { select: { updatedAt: true } } } });
  const startedAt = new Date(Math.max(clock.getTime(), stamps?.updatedAt.getTime() ?? 0, stamps?.aiGuide?.updatedAt.getTime() ?? 0));
  const cases = await prisma.aiEvalCase.findMany({ where: { lessonId }, orderBy: { id: "asc" } });
  if (cases.length === 0) return fail("Oltin savollar yo‘q");

  const system = buildTutorSystem(ctx);
  const results = await pool(cases, opts.concurrency ?? 4, async (c): Promise<CaseResult> => {
    const base = { id: c.id, question: c.question, expected: c.expected };
    try {
      const answer = await llm.text({ system, prompt: c.question });
      const v = await llm.object({ system: JUDGE_SYSTEM, prompt: judgePrompt(c.question, c.expected, answer), schema: verdict });
      return { ...base, answer, pass: v.pass, reason: v.reason };
    } catch (e) {
      return { ...base, error: e instanceof Error ? e.message : "Model xatosi" };
    }
  });

  await prisma.$transaction(results.filter((r) => r.pass !== undefined).map((r) =>
    prisma.aiEvalCase.update({ where: { id: r.id }, data: { lastPassed: r.pass!, lastRunAt: startedAt } })));

  const passed = results.filter((r) => r.pass === true).length;
  const errors = results.filter((r) => r.error).length;
  return ok({ summary: { total: results.length, passed, failed: results.length - passed - errors, errors, rate: passed / results.length }, results });
}
