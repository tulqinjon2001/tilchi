import { prisma, type Prisma } from "@tilchi/db";
import { fail, guarded, ok, parseInput, type Result } from "./result";
import { chapterInput, layoutInput, lessonInput, wordInput, type Layout } from "./schemas";
import { isEditable, type Status } from "./status";

type Db = Prisma.TransactionClient | typeof prisma;
const LOCKED = "Nashr qilingan nashrni tahrirlab bo‘lmaydi, yangi versiya yarating";

async function editionStatus(db: Db, editionId: string) {
  return (await db.bookEdition.findUnique({ where: { id: editionId }, select: { status: true } }))?.status as Status | undefined;
}
/** Chapters and lessons can only change while the edition is a draft or in review. */
async function editable(db: Db, editionId: string): Promise<Result<void>> {
  const s = await editionStatus(db, editionId);
  if (!s) return fail("Nashr topilmadi");
  return isEditable(s) ? ok(undefined) : fail(LOCKED);
}
const editionOfChapter = async (id: string) => (await prisma.chapter.findUnique({ where: { id }, select: { editionId: true } }))?.editionId;
const editionOfLesson = async (id: string) =>
  (await prisma.lesson.findUnique({ where: { id }, select: { chapter: { select: { editionId: true } } } }))?.chapter.editionId;

// ===== chapters =====
export async function createChapter(editionId: string, input: unknown): Promise<Result<{ id: string }>> {
  const p = parseInput(chapterInput, input);
  if (!p.ok) return p;
  return prisma.$transaction(async (tx) => {
    const e = await editable(tx, editionId);
    if (!e.ok) return e;
    const last = await tx.chapter.aggregate({ where: { editionId }, _max: { order: true } });
    return ok({ id: (await tx.chapter.create({ data: { editionId, title: p.data.title, order: (last._max.order ?? 0) + 1 } })).id });
  });
}

export async function updateChapter(id: string, input: unknown): Promise<Result> {
  const p = parseInput(chapterInput, input);
  if (!p.ok) return p;
  const editionId = await editionOfChapter(id);
  if (!editionId) return fail("Bob topilmadi");
  const e = await editable(prisma, editionId);
  if (!e.ok) return e;
  await prisma.chapter.update({ where: { id }, data: { title: p.data.title } });
  return ok(undefined);
}

export async function deleteChapter(id: string): Promise<Result> {
  const editionId = await editionOfChapter(id);
  if (!editionId) return fail("Bob topilmadi");
  const e = await editable(prisma, editionId);
  if (!e.ok) return e;
  await prisma.chapter.delete({ where: { id } }); // lessons, steps, guides and eval cases cascade
  return ok(undefined);
}

// ===== lessons =====
async function slugTaken(db: Db, editionId: string, slug: string, exceptLessonId?: string) {
  return (await db.lesson.count({ where: { slug, chapter: { editionId }, ...(exceptLessonId ? { id: { not: exceptLessonId } } : {}) } })) > 0;
}

export async function createLesson(chapterId: string, input: unknown): Promise<Result<{ id: string }>> {
  const p = parseInput(lessonInput, input);
  if (!p.ok) return p;
  return prisma.$transaction(async (tx) => {
    const ch = await tx.chapter.findUnique({ where: { id: chapterId }, select: { editionId: true } });
    if (!ch) return fail("Bob topilmadi");
    const e = await editable(tx, ch.editionId);
    if (!e.ok) return e;
    // Slug is unique across the whole edition: it identifies the lesson in URLs.
    if (await slugTaken(tx, ch.editionId, p.data.slug)) return fail("Bu slug nashrda band, boshqasini tanlang");
    const last = await tx.lesson.aggregate({ where: { chapterId }, _max: { order: true } });
    return ok({ id: (await tx.lesson.create({ data: { chapterId, order: (last._max.order ?? 0) + 1, ...p.data } })).id });
  });
}

export async function updateLesson(id: string, input: unknown): Promise<Result> {
  const p = parseInput(lessonInput, input);
  if (!p.ok) return p;
  return prisma.$transaction(async (tx) => {
    const l = await tx.lesson.findUnique({ where: { id }, select: { chapter: { select: { editionId: true } } } });
    if (!l) return fail("Dars topilmadi");
    const e = await editable(tx, l.chapter.editionId);
    if (!e.ok) return e;
    if (await slugTaken(tx, l.chapter.editionId, p.data.slug, id)) return fail("Bu slug nashrda band, boshqasini tanlang");
    await tx.lesson.update({ where: { id }, data: { ...p.data, pageRef: p.data.pageRef ?? null } });
    return ok(undefined);
  });
}

export async function deleteLesson(id: string): Promise<Result> {
  const editionId = await editionOfLesson(id);
  if (!editionId) return fail("Dars topilmadi");
  const e = await editable(prisma, editionId);
  if (!e.ok) return e;
  await prisma.lesson.delete({ where: { id } });
  return ok(undefined);
}

/**
 * Save the whole structure order in one go (what drag-and-drop produces). The submitted layout must
 * contain exactly the edition's current chapters and lessons, otherwise someone else changed the
 * structure meanwhile and the editor must reload instead of overwriting their work.
 * Reordering is NOT a content change, so lesson.updatedAt is preserved (a re-order must not make
 * the AI evaluation stale).
 */
export async function saveLayout(editionId: string, input: unknown): Promise<Result> {
  const p = parseInput(layoutInput, input);
  if (!p.ok) return p;
  const layout: Layout = p.data;
  return prisma.$transaction(async (tx) => {
    const e = await editable(tx, editionId);
    if (!e.ok) return e;
    const chapters = await tx.chapter.findMany({ where: { editionId }, include: { lessons: { select: { id: true, chapterId: true, order: true, updatedAt: true } } } });
    const same = (a: string[], b: string[]) => a.length === b.length && new Set(a).size === a.length && [...a].sort().every((v, i) => v === [...b].sort()[i]);
    const lessons = chapters.flatMap((c) => c.lessons);
    if (!same(layout.map((c) => c.chapterId), chapters.map((c) => c.id)) || !same(layout.flatMap((c) => c.lessonIds), lessons.map((l) => l.id)))
      return fail("Tuzilma boshqa joyda o‘zgargan, sahifani yangilang");

    const byId = new Map(lessons.map((l) => [l.id, l]));
    for (const [ci, c] of layout.entries()) {
      await tx.chapter.update({ where: { id: c.chapterId }, data: { order: ci + 1 } });
      for (const [li, lessonId] of c.lessonIds.entries()) {
        const cur = byId.get(lessonId)!;
        if (cur.chapterId === c.chapterId && cur.order === li + 1) continue;
        await tx.lesson.update({ where: { id: lessonId }, data: { chapterId: c.chapterId, order: li + 1, updatedAt: cur.updatedAt } });
      }
    }
    return ok(undefined);
  }, { timeout: 30_000 });
}

// ===== words =====
export async function createWord(input: unknown): Promise<Result<{ id: string }>> {
  const p = parseInput(wordInput, input);
  if (!p.ok) return p;
  return guarded(async () => ok({ id: (await prisma.word.create({ data: p.data })).id }), {
    unique: "Bunday so‘z (lemma + turkum) bu tilda allaqachon bor",
    fk: "Bunday til yo‘q",
  });
}

export async function updateWord(id: string, input: unknown): Promise<Result> {
  const p = parseInput(wordInput, input);
  if (!p.ok) return p;
  const cur = await prisma.word.findUnique({ where: { id }, select: { languageCode: true, lemma: true, pos: true } });
  if (!cur) return fail("So‘z topilmadi");
  const identityChanged = cur.languageCode !== p.data.languageCode || cur.lemma !== p.data.lemma || cur.pos !== p.data.pos;
  if (identityChanged) {
    // Lemma/part of speech identify the word in live lessons and in learners' SRS cards.
    const live = await prisma.lessonWord.count({ where: { wordId: id, lesson: { chapter: { edition: { status: { in: ["PUBLISHED", "ARCHIVED"] } } } } } });
    const cards = await prisma.userCard.count({ where: { wordId: id } });
    if (live + cards > 0) return fail("So‘z nashr qilingan darsda ishlatilgan: faqat tarjima, misol va audioni o‘zgartirish mumkin");
  }
  return guarded(async () => {
    await prisma.word.update({ where: { id }, data: { ...p.data, example: p.data.example ?? null, audioUrl: p.data.audioUrl ?? null } });
    return ok(undefined);
  }, { unique: "Bunday so‘z (lemma + turkum) bu tilda allaqachon bor" });
}

export async function deleteWord(id: string): Promise<Result> {
  const [lessons, cards] = await Promise.all([prisma.lessonWord.count({ where: { wordId: id } }), prisma.userCard.count({ where: { wordId: id } })]);
  if (lessons + cards > 0) return fail("So‘z darslarga yoki o‘quvchilarning kartochkalariga bog‘langan, o‘chirib bo‘lmaydi");
  return guarded(async () => { await prisma.word.delete({ where: { id } }); return ok(undefined); });
}

export async function listWords(opts: { languageCode?: string; q?: string; page?: number; pageSize?: number }) {
  const pageSize = opts.pageSize ?? 50;
  const where: Prisma.WordWhereInput = {
    ...(opts.languageCode ? { languageCode: opts.languageCode } : {}),
    ...(opts.q?.trim() ? { OR: [{ lemma: { contains: opts.q.trim(), mode: "insensitive" } }, { translation: { contains: opts.q.trim(), mode: "insensitive" } }] } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.word.findMany({ where, orderBy: [{ languageCode: "asc" }, { lemma: "asc" }], skip: ((opts.page ?? 1) - 1) * pageSize, take: pageSize }),
    prisma.word.count({ where }),
  ]);
  return { rows, total, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

// ===== words <-> lessons =====
export async function attachWord(lessonId: string, wordId: string): Promise<Result> {
  return prisma.$transaction(async (tx) => {
    const lesson = await tx.lesson.findUnique({ where: { id: lessonId }, select: { chapter: { select: { editionId: true, edition: { select: { book: { select: { languageCode: true } } } } } } } });
    if (!lesson) return fail("Dars topilmadi");
    const e = await editable(tx, lesson.chapter.editionId);
    if (!e.ok) return e;
    const word = await tx.word.findUnique({ where: { id: wordId }, select: { languageCode: true } });
    if (!word) return fail("So‘z topilmadi");
    if (word.languageCode !== lesson.chapter.edition.book.languageCode) return fail("So‘z boshqa tilga tegishli");
    await tx.lessonWord.createMany({ data: [{ lessonId, wordId }], skipDuplicates: true });
    return ok(undefined);
  });
}

export async function detachWord(lessonId: string, wordId: string): Promise<Result> {
  const editionId = await editionOfLesson(lessonId);
  if (!editionId) return fail("Dars topilmadi");
  const e = await editable(prisma, editionId);
  if (!e.ok) return e;
  // A vocab step that lists this word would be left pointing at a word the lesson no longer owns.
  const vocab = await prisma.lessonStep.findMany({ where: { lessonId, type: "vocab" }, select: { payload: true } });
  if (vocab.some((s) => ((s.payload as { wordIds?: string[] } | null)?.wordIds ?? []).includes(wordId)))
    return fail("So‘z darsning “so‘zlar” bosqichida ishlatilgan, avval o‘sha bosqichdan olib tashlang");
  await prisma.lessonWord.deleteMany({ where: { lessonId, wordId } });
  return ok(undefined);
}
