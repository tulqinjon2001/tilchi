import { PDFDocument } from "pdf-lib";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@tilchi/db";
import { importLesson, saveImportedLesson, slugFrom } from "@/server/admin/import-lesson";
import type { ImportedLesson } from "@/server/ai/import-lesson";
import type { Llm } from "@/server/ai/llm";
import { makeEdition } from "./fixtures-admin";

afterAll(async () => { await prisma.$disconnect(); });

const draft = (over: Partial<ImportedLesson> = {}): ImportedLesson => ({
  title: "Давайте познакомимся",
  steps: [
    { type: "material", payload: { text: "— Здравствуйте.", images: [] } },
    { type: "explain", payload: { markdown: "Tanishish", offTextbook: false } },
    { type: "quiz", payload: { items: [{ kind: "fill", prompt: "___ зовут Макс.", answers: ["Меня"] }] } },
  ],
  words: [
    { lemma: "друг", translation: "do‘st", pos: "noun", example: "Это мой друг." },
    { lemma: "брат", translation: "aka", pos: "noun", example: "" },
  ],
  dropped: 1,
  ...over,
});

const lessonRow = (id: string) =>
  prisma.lesson.findUniqueOrThrow({ where: { id }, include: { steps: { orderBy: { order: "asc" } }, words: { include: { word: true } } } });

describe("saving an imported lesson", () => {
  it("adds the lesson at the end of the chapter with steps and words", async () => {
    const w = await makeEdition();
    const r = await saveImportedLesson(w.chapter.id, draft());
    if (!r.ok) throw new Error(r.error);
    expect(r.data).toMatchObject({ steps: 4, newWords: 2, knownWords: [], dropped: 1 });
    const lesson = await lessonRow(r.data.lessonId);
    expect(lesson).toMatchObject({ order: 2, slug: "davayte-poznakomimsya", title: "Давайте познакомимся", status: "DRAFT" });
    expect(lesson.steps.map((s) => s.type)).toEqual(["material", "explain", "vocab", "quiz"]);
    expect(lesson.words.map((x) => x.word.lemma).sort()).toEqual(["брат", "друг"]);
    expect((lesson.steps[2]!.payload as { wordIds: string[] }).wordIds.sort()).toEqual(lesson.words.map((x) => x.wordId).sort());
  });

  it("reuses dictionary words without changing them and keeps addresses unique", async () => {
    const w = await makeEdition();
    await prisma.word.create({ data: { languageCode: w.code, lemma: "друг", pos: "noun", translation: "o‘rtoq" } });
    const first = await saveImportedLesson(w.chapter.id, draft());
    const second = await saveImportedLesson(w.chapter.id, draft());
    if (!first.ok || !second.ok) throw new Error("not saved");
    expect(first.data).toMatchObject({ newWords: 1, knownWords: ["друг"] });
    expect(second.data).toMatchObject({ newWords: 0, knownWords: ["друг", "брат"] });
    expect((await lessonRow(second.data.lessonId)).slug).toBe("davayte-poznakomimsya-2");
    expect(await prisma.word.findMany({ where: { languageCode: w.code, lemma: "друг" } })).toMatchObject([{ translation: "o‘rtoq" }]);
  });

  it("refuses a published edition and an empty draft, and leaves nothing behind", async () => {
    const published = await makeEdition({ status: "PUBLISHED" });
    expect((await saveImportedLesson(published.chapter.id, draft())).ok).toBe(false);
    const w = await makeEdition();
    expect((await saveImportedLesson(w.chapter.id, draft({ steps: [] }))).ok).toBe(false);
    expect(await prisma.lesson.count({ where: { chapterId: w.chapter.id } })).toBe(1);
    expect(await prisma.word.count({ where: { languageCode: w.code } })).toBe(0);
  });

  it("spells out titles for the address", () => {
    expect([slugFrom("Урок №1: Это мой дом!"), slugFrom("Unit 2 — My family"), slugFrom("***")]).toEqual(["urok-1-eto-moy-dom", "unit-2-my-family", "dars"]);
  });
});

describe("importing from the source PDF", () => {
  const book = async () => {
    const doc = await PDFDocument.create();
    for (let i = 0; i < 5; i++) doc.addPage([100, 100]);
    return doc.save();
  };

  it("sends only the chosen pages to the model and saves the result", async () => {
    const w = await makeEdition();
    await prisma.bookEdition.update({ where: { id: w.edition.id }, data: { sourceFileUrl: "private/source/x.pdf" } });
    let sent = 0;
    const llm: Llm = {
      text: async () => "",
      object: async (o) => {
        sent = (await PDFDocument.load(o.file!)).getPageCount();
        return {
          title: "Hello", material: "Hello!", explain: "Salom", grammar: [], speak: [], exercises: [], quiz: [],
          words: [{ lemma: "hello", translation: "salom", pos: "interj", example: "Hello!" }],
        } as never;
      },
    };
    const r = await importLesson(w.chapter.id, 2, 3, llm, async () => book());
    expect(r).toMatchObject({ ok: true, data: { title: "Hello", steps: 3 } });
    expect(sent).toBe(2);
  });

  it("does not ask the model without a PDF, with a bad range or on a published edition", async () => {
    const llm: Llm = { text: async () => "", object: async () => { throw new Error("asked"); } };
    const w = await makeEdition();
    expect(await importLesson(w.chapter.id, 1, 2, llm, async () => book())).toMatchObject({ ok: false, error: expect.stringContaining("manba PDF") });
    await prisma.bookEdition.update({ where: { id: w.edition.id }, data: { sourceFileUrl: "private/source/x.pdf" } });
    expect(await importLesson(w.chapter.id, 4, 9, llm, async () => book())).toMatchObject({ ok: false, error: "Kitobda 5 sahifa bor" });
    await prisma.bookEdition.update({ where: { id: w.edition.id }, data: { status: "PUBLISHED" } });
    expect(await importLesson(w.chapter.id, 1, 2, llm, async () => book())).toMatchObject({ ok: false, error: expect.stringContaining("Nashr qilingan") });
  });
});
