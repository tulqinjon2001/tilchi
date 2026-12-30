import { prisma } from "@tilchi/db";
import { fail, ok, type Result } from "../admin/result";

/**
 * Start a book on a profile. Idempotent. The first lesson is unlocked here: unlocking is server-owned
 * (clients can never set unlockedAt), later lessons unlock when the learning engine grades a quiz.
 */
export async function enrollProfile(profileId: string, languageCode: string, slug: string, now = new Date()): Promise<Result<{ editionId: string }>> {
  const book = await prisma.book.findFirst({
    where: { slug, languageCode, status: "PUBLISHED", editions: { some: { status: "PUBLISHED", publishedAt: { not: null } } } },
    select: { editions: { where: { status: "PUBLISHED", publishedAt: { not: null } }, orderBy: { version: "desc" }, take: 1, select: { id: true } } },
  });
  const editionId = book?.editions[0]?.id;
  if (!editionId) return fail("Kitob topilmadi");

  return prisma.$transaction(async (tx) => {
    const enrollment = await tx.bookEnrollment.upsert({
      where: { profileId_editionId: { profileId, editionId } },
      create: { profileId, editionId }, update: {},
    });
    const first = await tx.lesson.findFirst({ where: { status: "PUBLISHED", chapter: { editionId } }, orderBy: [{ chapter: { order: "asc" } }, { order: "asc" }], select: { id: true } });
    if (first) {
      await tx.lessonProgress.upsert({
        where: { enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId: first.id } },
        create: { enrollmentId: enrollment.id, lessonId: first.id, unlockedAt: now }, update: {},
      });
    }
    return ok({ editionId });
  });
}

/** This profile's lesson rows in an edition, by lesson id; null when the book has not been started. */
export async function editionProgress(profileId: string, editionId: string) {
  const e = await prisma.bookEnrollment.findUnique({
    where: { profileId_editionId: { profileId, editionId } },
    select: { progress: { select: { lessonId: true, unlockedAt: true, completedAt: true, bestScore: true } } },
  });
  return e && new Map(e.progress.map((p) => [p.lessonId, p]));
}
