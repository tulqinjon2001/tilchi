import { prisma } from "@tilchi/db";

let n = 0;
const uniq = (p: string) => `${p}-${Date.now()}-${++n}`;
const choice = { kind: "choice", prompt: "q", options: ["a", "b"], answer: [0] };

/** A complete, publishable edition (DRAFT unless `status` says otherwise). Mutate it in tests to break one rule. */
export async function makeEdition(opts: { status?: "DRAFT" | "REVIEW" | "PUBLISHED"; lessons?: number } = {}) {
  const code = uniq("l").slice(0, 20);
  await prisma.language.create({ data: { code, name: "T" } });
  const author = await prisma.rightsHolder.create({ data: { name: "Author", type: "AUTHOR", bio: "bio" } });
  const publisher = await prisma.rightsHolder.create({ data: { name: "Pub", type: "PUBLISHER", bio: "bio" } });
  const book = await prisma.book.create({
    data: {
      languageCode: code, slug: uniq("b"), title: "Book", description: "d", levelFrom: "A0", levelTo: "A1",
      contributors: { create: [{ holderId: author.id, role: "AUTHOR" }, { holderId: publisher.id, role: "PUBLISHER" }] },
    },
  });
  const edition = await prisma.bookEdition.create({
    data: {
      bookId: book.id, name: "1", status: opts.status ?? "DRAFT",
      licenses: { create: [{ holderId: publisher.id, scope: "all", grantedAt: new Date("2026-01-01"), expiresAt: new Date("2099-01-01"), documentUrl: "private/doc.pdf" }] },
    },
  });
  const chapter = await prisma.chapter.create({ data: { editionId: edition.id, order: 1, title: "C" } });
  const lessonIds: string[] = [];
  for (let i = 1; i <= (opts.lessons ?? 1); i++) {
    const lesson = await prisma.lesson.create({
      data: {
        chapterId: chapter.id, order: i, slug: `l${i}`, title: `Lesson ${i}`,
        steps: { create: [
          { order: 0, type: "material", payload: { text: "hi", images: [] } },
          { order: 1, type: "explain", payload: { markdown: "x" } },
          { order: 2, type: "quiz", payload: { items: [choice] } },
        ] },
        aiGuide: { create: { goals: "g", grammarNotes: "n", commonMistakes: [], answerKeys: [{ q: 1 }], scopeLimits: "s" } },
      },
    });
    // Evaluation ran AFTER the content was last touched.
    const ranAt = new Date(Date.now() + 1000);
    await prisma.aiEvalCase.createMany({
      data: Array.from({ length: 20 }, (_, k) => ({ lessonId: lesson.id, question: `q${k}`, expected: "e", lastPassed: true, lastRunAt: ranAt })),
    });
    lessonIds.push(lesson.id);
  }
  return { code, book, edition, chapter, lessonIds, author, publisher };
}
