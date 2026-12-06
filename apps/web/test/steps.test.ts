import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@tilchi/db";
import { createStep, deleteStep, moveStep, saveStep } from "@/server/admin/steps";
import { attachWord, createWord } from "@/server/admin/structure";
import { previewPublishIssues } from "@/server/admin/editions";
import { makeEdition } from "./fixtures-admin";

afterAll(async () => { await prisma.$disconnect(); });
const order = async (lessonId: string) => (await prisma.lessonStep.findMany({ where: { lessonId }, orderBy: { order: "asc" } })).map((s) => s.type);

describe("steps", () => {
  it("creates, reorders contiguously, deletes and renumbers", async () => {
    const w = await makeEdition();
    const l = w.lessonIds[0]!;
    expect(await order(l)).toEqual(["material", "explain", "quiz"]);
    expect((await createStep(l, "speak")).ok).toBe(true);
    expect(await order(l)).toEqual(["material", "explain", "quiz", "speak"]);
    const speak = (await prisma.lessonStep.findFirstOrThrow({ where: { lessonId: l, type: "speak" } })).id;
    await moveStep(speak, -1); await moveStep(speak, -1);
    expect(await order(l)).toEqual(["material", "speak", "explain", "quiz"]);
    await moveStep(speak, -1); await moveStep(speak, -1); // already first: no-op
    expect(await order(l)).toEqual(["speak", "material", "explain", "quiz"]);
    await deleteStep(speak);
    expect((await prisma.lessonStep.findMany({ where: { lessonId: l }, orderBy: { order: "asc" } })).map((s) => s.order)).toEqual([0, 1, 2]);
    expect(await createStep(l, "bogus")).toMatchObject({ ok: false });
  });

  it("saveStep validates against the private schema and explains why", async () => {
    const w = await makeEdition();
    const quiz = await prisma.lessonStep.findFirstOrThrow({ where: { lessonId: w.lessonIds[0]!, type: "quiz" } });
    const bad = await saveStep(quiz.id, JSON.stringify({ items: [{ kind: "choice", prompt: "q", options: ["a"], answer: [0] }] }));
    expect(bad).toMatchObject({ ok: false });
    expect((bad as { error: string }).error).toContain("items.0.options");
    expect(await saveStep(quiz.id, "{ not json")).toMatchObject({ ok: false });
    expect((await prisma.lessonStep.findUniqueOrThrow({ where: { id: quiz.id } })).payload).toEqual(quiz.payload); // unchanged
    const good = { items: [{ kind: "fill", prompt: "I ___ happy", answers: ["am"] }] };
    expect((await saveStep(quiz.id, JSON.stringify(good))).ok).toBe(true);
    expect((await prisma.lessonStep.findUniqueOrThrow({ where: { id: quiz.id } })).payload).toEqual(good);
  });

  it("vocab steps may only use words attached to the lesson", async () => {
    const w = await makeEdition();
    const l = w.lessonIds[0]!;
    const mk = async (lemma: string) => { const r = await createWord({ languageCode: w.code, lemma, pos: "noun", translation: "t" }); if (!r.ok) throw new Error("setup"); return r.data.id; };
    const mine = await mk("a" + Date.now()), other = await mk("b" + Date.now());
    await attachWord(l, mine);
    const step = await createStep(l, "vocab");
    if (!step.ok) throw new Error("setup");
    expect(await saveStep(step.data.id, { wordIds: [other] })).toMatchObject({ ok: false });
    expect((await saveStep(step.data.id, { wordIds: [mine] })).ok).toBe(true);
  });

  it("is locked when published", async () => {
    const w = await makeEdition({ status: "PUBLISHED" });
    const l = w.lessonIds[0]!;
    const s = await prisma.lessonStep.findFirstOrThrow({ where: { lessonId: l } });
    expect(await createStep(l, "speak")).toMatchObject({ ok: false });
    expect(await saveStep(s.id, s.payload)).toMatchObject({ ok: false });
    expect(await deleteStep(s.id)).toMatchObject({ ok: false });
    expect(await moveStep(s.id, 1)).toMatchObject({ ok: false });
    expect(await prisma.lessonStep.count({ where: { lessonId: l } })).toBe(3);
  });

  it("editing content makes the AI evaluation stale (unlike re-ordering lessons)", async () => {
    const w = await makeEdition();
    expect(await previewPublishIssues(w.edition.id)).toEqual([]);
    const exp = await prisma.lessonStep.findFirstOrThrow({ where: { lessonId: w.lessonIds[0]!, type: "explain" } });
    await new Promise((r) => setTimeout(r, 1500)); // eval ran at now+1s in the fixture
    expect((await saveStep(exp.id, { markdown: "changed", offTextbook: false })).ok).toBe(true);
    expect((await previewPublishIssues(w.edition.id))!.length).toBeGreaterThan(0);
  });
});
