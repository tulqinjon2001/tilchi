import { prisma, type Prisma } from "@tilchi/db";
import { readLesson, type ImportedLesson } from "../ai/import-lesson";
import type { Llm } from "../ai/llm";
import { getStorage } from "../storage";
import { cutPages } from "./pdf-pages";
import { fail, ok, type Result } from "./result";
import { wordInput } from "./schemas";
import { isEditable, type Status } from "./status";
import { describeIssues } from "./steps";

const LOCKED = "Nashr qilingan nashrni tahrirlab bo‘lmaydi, yangi versiya yarating";

export type Imported = {
  lessonId: string;
  title: string;
  steps: number;
  newWords: number;
  /** Words that were already in the dictionary: their translation was left as it was. */
  knownWords: string[];
  dropped: number;
};

const LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p",
  р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};

/** Lesson addresses are Latin only, so a Russian title is spelled out. */
export function slugFrom(title: string): string {
  const latin = [...title.toLowerCase()].map((c) => LATIN[c] ?? c).join("");
  return latin.replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "") || "dars";
}

async function chapterOf(chapterId: string) {
  return prisma.chapter.findUnique({
    where: { id: chapterId },
    select: { editionId: true, edition: { select: { status: true, sourceFileUrl: true, book: { select: { language: { select: { code: true, name: true } } } } } } },
  });
}

/** Put a draft read from the textbook at the end of a chapter: lesson, steps and words, all or nothing. */
export async function saveImportedLesson(chapterId: string, lesson: ImportedLesson): Promise<Result<Imported>> {
  const chapter = await chapterOf(chapterId);
  if (!chapter) return fail("Bob topilmadi");
  if (!isEditable(chapter.edition.status as Status)) return fail(LOCKED);
  const languageCode = chapter.edition.book.language.code;
  const steps = lesson.steps.filter((s) => describeIssues(s.type, s.payload).length === 0);
  if (!steps.length) return fail("Sahifalardan dars tuzib bo‘lmadi, boshqa oraliqni sinab ko‘ring");
  const words = lesson.words.flatMap((w) => {
    const valid = wordInput.safeParse({ ...w, languageCode });
    return valid.success ? [valid.data] : [];
  });

  return prisma.$transaction(async (tx) => {
    const title = lesson.title.slice(0, 160) || "Yangi dars";
    const base = slugFrom(title);
    const taken = new Set(
      (await tx.lesson.findMany({ where: { chapter: { editionId: chapter.editionId } }, select: { slug: true } })).map((l) => l.slug),
    );
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    const last = await tx.lesson.aggregate({ where: { chapterId }, _max: { order: true } });
    const { id: lessonId } = await tx.lesson.create({ data: { chapterId, slug, title, order: (last._max.order ?? 0) + 1 } });

    const wordIds: string[] = [];
    const knownWords: string[] = [];
    for (const data of words) {
      const { count } = await tx.word.createMany({ data: [data], skipDuplicates: true });
      if (!count) knownWords.push(data.lemma);
      const word = await tx.word.findFirstOrThrow({ where: { languageCode, lemma: data.lemma, pos: data.pos }, select: { id: true } });
      wordIds.push(word.id);
    }
    await tx.lessonWord.createMany({ data: wordIds.map((wordId) => ({ lessonId, wordId })), skipDuplicates: true });

    // The word list comes right after the explanation, as in a hand-made lesson.
    const ordered: { type: string; payload: unknown }[] = [...steps];
    if (wordIds.length) {
      const after = ordered.findLastIndex((s) => s.type === "material" || s.type === "explain");
      ordered.splice(after + 1, 0, { type: "vocab", payload: { wordIds } });
    }
    await tx.lessonStep.createMany({
      data: ordered.map((s, order) => ({ lessonId, order, type: s.type, payload: s.payload as Prisma.InputJsonValue })),
    });
    return ok({ lessonId, title, steps: ordered.length, newWords: wordIds.length - knownWords.length, knownWords, dropped: lesson.dropped });
  }, { timeout: 30_000 });
}

async function readStored(key: string): Promise<Uint8Array | null> {
  const file = await getStorage().get(key);
  return file ? new Uint8Array(await new Response(file.body).arrayBuffer()) : null;
}

/**
 * Pages `from`..`to` of the edition's private source PDF become a draft lesson. Only those pages are sent
 * to the model. Admin-only, like the PDF itself; the caller enforces that.
 */
export async function importLesson(
  chapterId: string,
  from: number,
  to: number,
  llm: Llm,
  read: (key: string) => Promise<Uint8Array | null> = readStored,
): Promise<Result<Imported>> {
  const chapter = await chapterOf(chapterId);
  if (!chapter) return fail("Bob topilmadi");
  // Checked before the model is asked: reading pages costs money.
  if (!isEditable(chapter.edition.status as Status)) return fail(LOCKED);
  if (!chapter.edition.sourceFileUrl) return fail("Avval nashrga manba PDF yuklang");
  const source = await read(chapter.edition.sourceFileUrl);
  if (!source) return fail("Manba PDF topilmadi, qayta yuklang");
  const cut = await cutPages(source, from, to);
  if (!cut.ok) return cut;

  let lesson: ImportedLesson;
  try {
    lesson = await readLesson(cut.data.pdf, chapter.edition.book.language, llm);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Model xatosi");
  }
  return saveImportedLesson(chapterId, lesson);
}
