import { prisma } from "@tilchi/db";
import { describe, expect, it, vi } from "vitest";
import type { Llm } from "@/server/ai/llm";
import { weakTopics } from "@/server/ai/mistakes";
import { id, makeWorld, type World } from "./fixtures";

/** Topic lists exist for real languages only, so move the fixture book to English. */
async function englishWorld() {
  const w = await makeWorld();
  await prisma.language.upsert({ where: { code: "en" }, update: {}, create: { code: "en", name: "English" } });
  const { edition } = await prisma.bookEnrollment.findUniqueOrThrow({ where: { id: w.enrollment.id }, include: { edition: true } });
  await prisma.book.update({ where: { id: edition.bookId }, data: { languageCode: "en" } });
  return w;
}

const attempt = (w: World, stepId: string, createdAt = new Date()) =>
  prisma.attemptLog.create({
    data: {
      id: id(), enrollmentId: w.enrollment.id, lessonId: w.lesson1.id, stepId,
      answer: { itemIndex: 0, kind: "choice", selected: [0] }, isCorrect: false, mistakeTags: [], createdAt,
    },
  });

const model = (results: { n: number; tags: string[] }[]) => {
  const object = vi.fn(async (_o: { prompt: string }) => ({ results }));
  return { llm: { text: async () => "", object } as unknown as Llm, object };
};

describe("mistake topics", () => {
  it("tags wrong exercise answers once and counts them per topic", async () => {
    const w = await englishWorld();
    const [, exercise, quiz] = w.lesson1.steps;
    const rows = [await attempt(w, exercise!.id), await attempt(w, exercise!.id), await attempt(w, exercise!.id)];
    const quizRow = await attempt(w, quiz!.id);
    await attempt(w, exercise!.id, new Date(Date.now() - 40 * 864e5)); // too old

    const { llm, object } = model([{ n: 1, tags: ["articles", "made_up"] }, { n: 2, tags: ["articles"] }, { n: 3, tags: [] }, { n: 9, tags: ["spelling"] }]);
    const found = await weakTopics(w.profile.id, "en", llm);
    expect(found).toMatchObject([{ tag: "articles", count: 2, lessonId: w.lesson1.id, lessonTitle: "L1" }]);
    expect(object.mock.calls[0]![0].prompt).toContain("To‘g‘ri javob: 4 | O‘quvchi javobi: 3");

    const tags = await prisma.attemptLog.findMany({ where: { id: { in: rows.map((r) => r.id) } }, select: { mistakeTags: true } });
    expect(tags.map((t) => t.mistakeTags.join()).sort()).toEqual(["articles", "articles", "other"]);
    expect((await prisma.attemptLog.findUniqueOrThrow({ where: { id: quizRow.id } })).mistakeTags).toEqual([]);

    expect(await weakTopics(w.profile.id, "en", llm)).toHaveLength(1);
    expect(object).toHaveBeenCalledTimes(1); // nothing left to tag
    expect(await weakTopics(w.other.id, "en", llm)).toEqual([]);
  });

  it("keeps working without the model", async () => {
    const w = await englishWorld();
    const row = await attempt(w, w.lesson1.steps[1]!.id);
    expect(await weakTopics(w.profile.id, "en", null)).toEqual([]);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const down: Llm = { text: async () => "", object: async () => { throw new Error("503"); } };
    expect(await weakTopics(w.profile.id, "en", down)).toEqual([]);
    vi.restoreAllMocks();
    expect((await prisma.attemptLog.findUniqueOrThrow({ where: { id: row.id } })).mistakeTags).toEqual([]); // retried later
  });
});
