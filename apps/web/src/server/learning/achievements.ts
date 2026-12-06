import { prisma } from "@tilchi/db";
import { activeDays } from "./activity";
import { streakFrom } from "./streak";

type Rule = { type: string; value: number };

/** Grant every achievement this learner now qualifies for. Idempotent; returns the new codes. */
export async function awardAchievements(learnerId: string): Promise<string[]> {
  const learner = await prisma.languageLearner.findUnique({
    where: { id: learnerId },
    include: { achievements: { select: { code: true } } },
  });
  if (!learner) return [];
  const owned = new Set(learner.achievements.map((a) => a.code));
  const open = (await prisma.achievement.findMany()).filter((a) => !owned.has(a.code));
  if (!open.length) return [];

  const inLanguage = { profileId: learner.profileId, edition: { book: { languageCode: learner.languageCode } } };
  const enrollments = await prisma.bookEnrollment.findMany({
    where: inLanguage,
    select: {
      completedAt: true,
      progress: { where: { completedAt: { not: null } }, select: { lessonId: true, bestScore: true } },
      edition: { select: { chapters: { select: { lessons: { where: { status: "PUBLISHED" }, select: { id: true } } } } } },
    },
  });

  const done = enrollments.flatMap((e) => e.progress);
  const chapters = enrollments.reduce((sum, e) => {
    const ids = new Set(e.progress.map((p) => p.lessonId));
    return sum + e.edition.chapters.filter((c) => c.lessons.length && c.lessons.every((l) => ids.has(l.id))).length;
  }, 0);

  const metrics: Record<string, number> = {
    lessons: done.length,
    chapters,
    books: enrollments.filter((e) => e.completedAt).length,
    streak: streakFrom(await activeDays(prisma, learnerId)).best,
    xp: learner.xpTotal,
    reviews: await prisma.reviewLog.count({ where: { card: { learnerId } } }),
    quiz_score: Math.max(0, ...enrollments.flatMap((e) => e.progress.map((p) => p.bestScore ?? 0))),
    placement: learner.placementAt ? 1 : 0,
  };

  const codes = open
    .filter((a) => {
      const rule = a.rule as Rule;
      return (metrics[rule.type] ?? 0) >= rule.value;
    })
    .map((a) => a.code);
  if (codes.length) {
    await prisma.userAchievement.createMany({ data: codes.map((code) => ({ learnerId, code })), skipDuplicates: true });
  }
  return codes;
}
