import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@tilchi/db";
import {
  attachWord, createChapter, createLesson, createWord, deleteChapter, deleteLesson, deleteWord,
  detachWord, saveLayout, updateLesson, updateWord,
} from "@/server/admin/structure";
import { previewPublishIssues } from "@/server/admin/editions";
import { makeEdition } from "./fixtures-admin";

afterAll(async () => { await prisma.$disconnect(); });

const lessonIn = (slug: string) => ({ title: "T", slug, passScore: 0.7, xpReward: 20 });
let n = 0;
const word = (code: string, extra = {}) => ({ languageCode: code, lemma: `w${Date.now()}${++n}`, pos: "noun", translation: "t", ...extra });

describe("chapters & lessons", () => {
  it("creates chapters/lessons with increasing order; slug is unique across the edition", async () => {
    const w = await makeEdition();
    const c2 = await createChapter(w.edition.id, { title: "Two" });
    expect(c2.ok).toBe(true);
    if (!c2.ok) return;
    expect((await prisma.chapter.findUniqueOrThrow({ where: { id: c2.data.id } })).order).toBe(2);
    expect((await createLesson(c2.data.id, lessonIn("fresh"))).ok).toBe(true);
    expect(await createLesson(w.chapter.id, lessonIn("fresh"))).toMatchObject({ ok: false }); // other chapter, same edition
    expect(await updateLesson(w.lessonIds[0]!, lessonIn("fresh"))).toMatchObject({ ok: false });
    expect(await updateLesson(w.lessonIds[0]!, lessonIn("l1"))).toMatchObject({ ok: true }); // own slug is fine
  });

  it("validates input", async () => {
    const w = await makeEdition();
    expect(await createLesson(w.chapter.id, { ...lessonIn("Bad Slug") })).toMatchObject({ ok: false });
    expect(await createLesson(w.chapter.id, { ...lessonIn("ok"), passScore: 0 })).toMatchObject({ ok: false });
    expect(await createChapter(w.edition.id, { title: " " })).toMatchObject({ ok: false });
  });

  it("everything is locked once the edition is published", async () => {
    const w = await makeEdition({ status: "PUBLISHED" });
    expect(await createChapter(w.edition.id, { title: "x" })).toMatchObject({ ok: false });
    expect(await createLesson(w.chapter.id, lessonIn("new"))).toMatchObject({ ok: false });
    expect(await updateLesson(w.lessonIds[0]!, lessonIn("l1"))).toMatchObject({ ok: false });
    expect(await deleteLesson(w.lessonIds[0]!)).toMatchObject({ ok: false });
    expect(await deleteChapter(w.chapter.id)).toMatchObject({ ok: false });
    expect(await saveLayout(w.edition.id, [{ chapterId: w.chapter.id, lessonIds: w.lessonIds }])).toMatchObject({ ok: false });
    expect(await prisma.lesson.count({ where: { id: { in: w.lessonIds } } })).toBe(1);
  });

  it("deleting a chapter removes its lessons", async () => {
    const w = await makeEdition({ lessons: 2 });
    expect((await deleteChapter(w.chapter.id)).ok).toBe(true);
    expect(await prisma.lesson.count({ where: { id: { in: w.lessonIds } } })).toBe(0);
  });
});

describe("saveLayout", () => {
  it("reorders and moves lessons across chapters", async () => {
    const w = await makeEdition({ lessons: 3 });
    const c2 = await createChapter(w.edition.id, { title: "Two" });
    if (!c2.ok) throw new Error("setup");
    const [a, b, c] = w.lessonIds as [string, string, string];
    const r = await saveLayout(w.edition.id, [{ chapterId: c2.data.id, lessonIds: [c] }, { chapterId: w.chapter.id, lessonIds: [b, a] }]);
    expect(r.ok).toBe(true);
    const chs = await prisma.chapter.findMany({ where: { editionId: w.edition.id }, orderBy: { order: "asc" }, include: { lessons: { orderBy: { order: "asc" } } } });
    expect(chs.map((x) => x.id)).toEqual([c2.data.id, w.chapter.id]);
    expect(chs[0]!.lessons.map((l) => l.id)).toEqual([c]);
    expect(chs[1]!.lessons.map((l) => l.id)).toEqual([b, a]);
  });

  it("rejects a stale layout (missing / extra / duplicate / foreign ids) and changes nothing", async () => {
    const w = await makeEdition({ lessons: 2 });
    const [a, b] = w.lessonIds as [string, string];
    const other = await makeEdition();
    for (const bad of [
      [{ chapterId: w.chapter.id, lessonIds: [a] }],
      [{ chapterId: w.chapter.id, lessonIds: [a, b, other.lessonIds[0]!] }],
      [{ chapterId: w.chapter.id, lessonIds: [a, a] }],
      [{ chapterId: other.chapter.id, lessonIds: [a, b] }],
      [{ chapterId: w.chapter.id, lessonIds: [a, b] }, { chapterId: w.chapter.id, lessonIds: [] }],
    ]) expect(await saveLayout(w.edition.id, bad)).toMatchObject({ ok: false });
    const ls = await prisma.lesson.findMany({ where: { id: { in: [a, b] } }, orderBy: { order: "asc" } });
    expect(ls.map((l) => l.id)).toEqual([a, b]);
  });

  it("reordering does not make the AI evaluation stale", async () => {
    const w = await makeEdition({ lessons: 2 });
    expect(await previewPublishIssues(w.edition.id)).toEqual([]);
    const [a, b] = w.lessonIds as [string, string];
    await new Promise((r) => setTimeout(r, 20));
    expect((await saveLayout(w.edition.id, [{ chapterId: w.chapter.id, lessonIds: [b, a] }])).ok).toBe(true);
    expect(await previewPublishIssues(w.edition.id)).toEqual([]);
  });
});

describe("words", () => {
  it("create, duplicate rejected, validation", async () => {
    const w = await makeEdition();
    const dto = word(w.code);
    expect((await createWord(dto)).ok).toBe(true);
    expect(await createWord(dto)).toMatchObject({ ok: false });
    expect(await createWord({ ...dto, pos: "bogus" })).toMatchObject({ ok: false });
    expect(await createWord(word("no-such-lang"))).toMatchObject({ ok: false });
  });

  it("identity is frozen once used in a published lesson; translation stays editable; delete blocked", async () => {
    const live = await makeEdition({ status: "PUBLISHED" });
    const dto = word(live.code);
    const created = await createWord(dto);
    if (!created.ok) throw new Error("setup");
    await prisma.lessonWord.create({ data: { lessonId: live.lessonIds[0]!, wordId: created.data.id } });
    expect(await updateWord(created.data.id, { ...dto, lemma: "changed" })).toMatchObject({ ok: false });
    expect(await updateWord(created.data.id, { ...dto, translation: "new" })).toMatchObject({ ok: true });
    expect(await deleteWord(created.data.id)).toMatchObject({ ok: false });
  });

  it("unused word can be renamed and deleted; optional fields clear", async () => {
    const w = await makeEdition();
    const dto = word(w.code, { example: "ex" });
    const c = await createWord(dto);
    if (!c.ok) throw new Error("setup");
    expect((await updateWord(c.data.id, { ...dto, lemma: dto.lemma + "x", example: "" })).ok).toBe(true);
    expect((await prisma.word.findUniqueOrThrow({ where: { id: c.data.id } })).example).toBeNull();
    expect((await deleteWord(c.data.id)).ok).toBe(true);
  });
});

describe("attach / detach words", () => {
  it("attaches idempotently, enforces language and lock", async () => {
    const w = await makeEdition();
    const other = await makeEdition();
    const mine = await createWord(word(w.code));
    const foreign = await createWord(word(other.code));
    if (!mine.ok || !foreign.ok) throw new Error("setup");
    expect((await attachWord(w.lessonIds[0]!, mine.data.id)).ok).toBe(true);
    expect((await attachWord(w.lessonIds[0]!, mine.data.id)).ok).toBe(true);
    expect(await prisma.lessonWord.count({ where: { lessonId: w.lessonIds[0]! } })).toBe(1);
    expect(await attachWord(w.lessonIds[0]!, foreign.data.id)).toMatchObject({ ok: false });

    const live = await makeEdition({ status: "PUBLISHED" });
    const lw = await createWord(word(live.code));
    if (!lw.ok) throw new Error("setup");
    expect(await attachWord(live.lessonIds[0]!, lw.data.id)).toMatchObject({ ok: false });
  });

  it("detach is blocked while a vocab step uses the word", async () => {
    const w = await makeEdition();
    const wd = await createWord(word(w.code));
    if (!wd.ok) throw new Error("setup");
    await attachWord(w.lessonIds[0]!, wd.data.id);
    await prisma.lessonStep.create({ data: { lessonId: w.lessonIds[0]!, order: 5, type: "vocab", payload: { wordIds: [wd.data.id] } } });
    expect(await detachWord(w.lessonIds[0]!, wd.data.id)).toMatchObject({ ok: false });
    await prisma.lessonStep.deleteMany({ where: { lessonId: w.lessonIds[0]!, type: "vocab" } });
    expect((await detachWord(w.lessonIds[0]!, wd.data.id)).ok).toBe(true);
  });
});
