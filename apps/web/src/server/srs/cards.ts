import type { Prisma } from "@tilchi/db";

type Tx = Prisma.TransactionClient;

/** Turn a lesson's words into review cards. Idempotent: a word has at most one card per learner. */
export async function addLessonCards(tx: Tx, learnerId: string, lessonId: string, now: Date) {
  // Serialize per learner, so two syncs cannot both create a card for the same word.
  await tx.$queryRaw`SELECT id FROM "LanguageLearner" WHERE id = ${learnerId} FOR UPDATE`;
  const words = await tx.word.findMany({
    where: { lessons: { some: { lessonId } }, userCards: { none: { learnerId } } },
    select: { id: true },
  });
  if (words.length) {
    await tx.userCard.createMany({ data: words.map((w) => ({ learnerId, wordId: w.id, source: "lesson", due: now })) });
  }
}
