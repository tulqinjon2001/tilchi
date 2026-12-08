import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { cutPages, MAX_PAGES } from "../admin/pdf-pages";
import { readLesson, WrongScript } from "./import-lesson";
import type { Llm } from "./llm";

async function book(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([100 + i, 100]);
  return doc.save();
}

describe("cutting pages out of a book", () => {
  it("keeps only the chosen pages, in order", async () => {
    const cut = await cutPages(await book(12), 3, 5);
    if (!cut.ok) throw new Error(cut.error);
    expect(cut.data.total).toBe(12);
    const part = await PDFDocument.load(cut.data.pdf);
    expect(part.getPages().map((p) => p.getWidth())).toEqual([102, 103, 104]);
  });

  it("refuses bad ranges and files that are not PDFs", async () => {
    const source = await book(MAX_PAGES + 3);
    for (const [from, to] of [[0, 2], [3, 2], [1.5, 2], [1, MAX_PAGES + 1], [MAX_PAGES + 3, MAX_PAGES + 4]] as const) {
      expect((await cutPages(source, from, to)).ok).toBe(false);
    }
    expect((await cutPages(new TextEncoder().encode("not a pdf"), 1, 1)).ok).toBe(false);
  });
});

const russian = { code: "ru", name: "Rus tili" };
const answer = (over: object = {}) => ({
  title: "Знакомство",
  material: "— Меня зовут Макс.",
  explain: "Tanishish.",
  grammar: [{ rule: "Ism aytish", examples: [{ source: "Меня́ зовут Макс.", uz: "Mening ismim Maks." }] }],
  words: [
    { lemma: "дру́г", translation: "do‘st", pos: "noun", example: "Это мой друг." },
    { lemma: "друг", translation: "do‘st", pos: "noun", example: "" },
    { lemma: "брат", translation: " ", pos: "noun", example: "" },
  ],
  speak: [{ prompt: "Ayting", targetText: "Это мой друг." }],
  exercises: [
    { kind: "choice", prompt: "Qaysi biri?", options: ["Да", "Нет"], answers: ["Да"] },
    { kind: "fill", prompt: "Bo‘sh joy yo‘q", answers: ["друг"] },
  ],
  quiz: [{ kind: "translate", prompt: "Bu kim?", answers: ["Кто это?"] }],
  ...over,
});
const model = (out: object): Llm => ({ text: async () => "", object: async () => out as never });

describe("reading a lesson from pages", () => {
  it("builds valid steps, drops broken items and removes stress marks and repeats", async () => {
    const lesson = await readLesson(new Uint8Array(), russian, model(answer()));
    expect(lesson.steps.map((s) => s.type)).toEqual(["material", "explain", "grammar", "speak", "exercise", "quiz"]);
    expect(lesson.dropped).toBe(1);
    expect(lesson.words).toEqual([{ lemma: "друг", translation: "do‘st", pos: "noun", example: "Это мой друг." }]);
    expect(JSON.stringify(lesson.steps[2])).toContain("Меня зовут Макс.");
  });

  it("keeps й and ё while removing stress marks", async () => {
    const lesson = await readLesson(new Uint8Array(), russian, model(answer({ material: "Мой её" })));
    expect(lesson.steps[0]!.payload).toMatchObject({ text: "Мой её" });
  });

  it("rejects a Russian lesson written in Latin letters", async () => {
    const latin = answer({ material: "— Menya zovut Maks." });
    await expect(readLesson(new Uint8Array(), russian, model(latin))).rejects.toThrow(WrongScript);
    await expect(readLesson(new Uint8Array(), { code: "en", name: "Ingliz tili" }, model(latin))).resolves.toBeDefined();
  });
});
