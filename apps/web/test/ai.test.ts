import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@tilchi/db";
import { z } from "zod";
import { addEvalCases, deleteEvalCase, saveGuide, updateEvalCase } from "@/server/admin/ai-admin";
import { previewPublishIssues } from "@/server/admin/editions";
import { draftGuide } from "@/server/ai/draft";
import { runEval } from "@/server/ai/eval";
import type { Llm } from "@/server/ai/llm";
import { buildTutorSystem } from "@/server/ai/prompts";
import { loadLessonContext } from "@/server/ai/context";
import { makeEdition } from "./fixtures-admin";

afterAll(async () => { await prisma.$disconnect(); });

/** Fake model: tutor answers "A:<question>"; the judge passes unless the question is in `failing`. */
function fakeLlm(failing: string[] = [], breaks: string[] = []): Llm & { prompts: string[]; systems: string[] } {
  const prompts: string[] = [], systems: string[] = [];
  return {
    prompts, systems,
    async text({ system, prompt }) {
      prompts.push(prompt); systems.push(system);
      if (breaks.includes(prompt)) throw new Error("network down");
      return "A:" + prompt;
    },
    async object({ prompt, schema }: { system: string; prompt: string; schema: z.ZodType<any> }) {
      const q = /Savol:\n(.*)\n/.exec(prompt)?.[1] ?? "";
      return schema.parse({ pass: !failing.includes(q), reason: "r" });
    },
  };
}

const guide = { goals: "g", grammarNotes: "n", scopeLimits: "s", mistakes: "xato => izoh", answerKeys: JSON.stringify([{ q: 1 }]) };
const casesOf = (lessonId: string) => prisma.aiEvalCase.findMany({ where: { lessonId }, orderBy: { question: "asc" } });

describe("guide and golden questions", () => {
  it("saveGuide validates and stores structured mistakes", async () => {
    const w = await makeEdition();
    const l = w.lessonIds[0]!;
    expect(await saveGuide(l, { ...guide, goals: " " })).toMatchObject({ ok: false });
    expect(await saveGuide(l, { ...guide, answerKeys: "not json" })).toMatchObject({ ok: false });
    expect(await saveGuide(l, { ...guide, answerKeys: "[]" })).toMatchObject({ ok: false });
    expect(await saveGuide(l, { ...guide, mistakes: "no arrow" })).toMatchObject({ ok: false });
    expect((await saveGuide(l, { ...guide, goals: "new goal" })).ok).toBe(true);
    const g = await prisma.lessonAiGuide.findUniqueOrThrow({ where: { lessonId: l } });
    expect(g.goals).toBe("new goal");
    expect(g.commonMistakes).toEqual([{ mistake: "xato", explanation: "izoh" }]);
  });

  it("is locked when published", async () => {
    const w = await makeEdition({ status: "PUBLISHED" });
    const l = w.lessonIds[0]!;
    expect(await saveGuide(l, guide)).toMatchObject({ ok: false });
    expect(await addEvalCases(l, "q => a")).toMatchObject({ ok: false });
    const c = (await casesOf(l))[0]!;
    expect(await updateEvalCase(c.id, { question: "x", expected: "y" })).toMatchObject({ ok: false });
    expect(await deleteEvalCase(c.id)).toMatchObject({ ok: false });
  });

  it("adds cases in bulk, skips duplicates, caps the total, resets a case when edited", async () => {
    const w = await makeEdition();
    const l = w.lessonIds[0]!;
    const before = (await casesOf(l)).length;
    expect(await addEvalCases(l, "new q1 => a\nnew q2 => b\nnew q1 => dup")).toMatchObject({ ok: true, data: { added: 2, skipped: 1 } });
    expect((await casesOf(l)).length).toBe(before + 2);
    expect(await addEvalCases(l, "bad line")).toMatchObject({ ok: false });
    const many = Array.from({ length: 60 }, (_, i) => `bulk ${i} => x`).join("\n");
    expect(await addEvalCases(l, many)).toMatchObject({ ok: false });

    const c = (await casesOf(l)).find((x) => x.lastPassed)!;
    expect((await updateEvalCase(c.id, { question: c.question, expected: "changed" })).ok).toBe(true);
    expect(await prisma.aiEvalCase.findUniqueOrThrow({ where: { id: c.id } })).toMatchObject({ lastPassed: null, lastRunAt: null });
  });
});

describe("runEval", () => {
  it("grades every case, stores results and makes a passing lesson publishable", async () => {
    const w = await makeEdition();
    const l = w.lessonIds[0]!;
    await prisma.aiEvalCase.updateMany({ where: { lessonId: l }, data: { lastPassed: null, lastRunAt: null } });
    const llm = fakeLlm();
    const r = await runEval(l, llm);
    expect(r).toMatchObject({ ok: true, data: { summary: { total: 20, passed: 20, failed: 0, errors: 0, rate: 1 } } });
    expect((await casesOf(l)).every((c) => c.lastPassed === true && c.lastRunAt)).toBe(true);
    expect(llm.systems[0]).toContain("Chegara"); // the guide is what the tutor is given
    expect(await previewPublishIssues(w.edition.id)).toEqual([]);
  });

  it("below 90% blocks publishing", async () => {
    const w = await makeEdition();
    const l = w.lessonIds[0]!;
    const qs = (await casesOf(l)).map((c) => c.question);
    const r = await runEval(l, fakeLlm(qs.slice(0, 3))); // 17/20 = 85%
    expect(r).toMatchObject({ ok: true, data: { summary: { passed: 17, failed: 3 } } });
    const issues = await previewPublishIssues(w.edition.id);
    expect(issues!.some((i) => /85%/.test(i.message))).toBe(true);
  });

  it("a failed model call keeps the previous result instead of passing or failing the case", async () => {
    const w = await makeEdition();
    const l = w.lessonIds[0]!;
    const [first] = await casesOf(l);
    await prisma.aiEvalCase.update({ where: { id: first!.id }, data: { lastPassed: false } });
    const r = await runEval(l, fakeLlm([], [first!.question]));
    expect(r).toMatchObject({ ok: true, data: { summary: { errors: 1, passed: 19 } } });
    expect((await prisma.aiEvalCase.findUniqueOrThrow({ where: { id: first!.id } })).lastPassed).toBe(false);
  });

  it("an edit made during the run makes the result stale", async () => {
    const w = await makeEdition();
    const l = w.lessonIds[0]!;
    const llm = fakeLlm();
    const slow: Llm = { ...llm, async text(o) { await prisma.lesson.update({ where: { id: l }, data: { updatedAt: new Date(Date.now() + 5000) } }); return llm.text(o); } };
    await runEval(l, slow);
    expect((await previewPublishIssues(w.edition.id))!.some((i) => i.message.includes("qayta o‘tkazing"))).toBe(true);
  });

  it("refuses without guide, without cases, or on a published edition", async () => {
    const w = await makeEdition();
    const l = w.lessonIds[0]!;
    await prisma.lessonAiGuide.delete({ where: { lessonId: l } });
    expect(await runEval(l, fakeLlm())).toMatchObject({ ok: false });
    const live = await makeEdition({ status: "PUBLISHED" });
    expect(await runEval(live.lessonIds[0]!, fakeLlm())).toMatchObject({ ok: false });
    expect(await runEval("nope", fakeLlm())).toMatchObject({ ok: false });
  });
});

describe("draft and prompts", () => {
  it("draftGuide returns a proposal and saves nothing", async () => {
    const w = await makeEdition();
    const l = w.lessonIds[0]!;
    const proposal = { goals: "g", grammarNotes: "n", scopeLimits: "s", commonMistakes: [], answerKeys: [{ question: "q", answers: ["a"] }], evalCases: Array.from({ length: 40 }, (_, i) => ({ question: `q${i}`, expected: "e" })).concat([{ question: " ", expected: "x" }]) };
    const llm = { ...fakeLlm(), async object() { return proposal; } } as unknown as Llm;
    const before = await prisma.lessonAiGuide.findUniqueOrThrow({ where: { lessonId: l } });
    const r = await draftGuide(l, llm);
    expect(r.ok && r.data.draft.evalCases.length).toBe(30); // blank dropped, capped at 30
    expect((await prisma.lessonAiGuide.findUniqueOrThrow({ where: { lessonId: l } })).updatedAt).toEqual(before.updatedAt);
  });

  it("draftGuide reports model errors, and refuses a lesson with no material", async () => {
    const w = await makeEdition();
    const broken = { ...fakeLlm(), async object() { throw new Error("quota"); } } as unknown as Llm;
    expect(await draftGuide(w.lessonIds[0]!, broken)).toMatchObject({ ok: false, error: "quota" });
    await prisma.lessonStep.deleteMany({ where: { lessonId: w.lessonIds[0]! } });
    expect(await draftGuide(w.lessonIds[0]!, fakeLlm())).toMatchObject({ ok: false });
  });

  it("the tutor prompt carries the scope limits and the learner-facing language", async () => {
    const w = await makeEdition();
    const ctx = await loadLessonContext(w.lessonIds[0]!);
    const s = buildTutorSystem(ctx!);
    expect(s).toContain("# Chegara");
    expect(s).toContain("Lesson 1");
  });
});
