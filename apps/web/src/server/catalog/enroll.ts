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

/** Edition ids this profile has started (for "Davom etish" instead of "Boshlash"). */
export async function enrolledEditionIds(profileId: string): Promise<Set<string>> {
  const rows = await prisma.bookEnrollment.findMany({ where: { profileId }, select: { editionId: true } });
  return new Set(rows.map((r) => r.editionId));
}
