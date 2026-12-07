import { prisma } from "@tilchi/db";
import type { PullPayload } from "@/lib/sync/ops";
import { dayOf } from "@/lib/day";
import { currentStreak } from "../learning/streak";

const iso = (d: Date | null) => (d ? d.toISOString() : null);

/**
 * Snapshot of server-owned progress for one profile. `since` is the cursor from the
 * previous pull. The new cursor is taken BEFORE querying, so a row written while we
 * read is simply sent again next time (client upserts are idempotent).
 */
export async function pullState(profileId: string, since: Date | null, now = new Date()): Promise<PullPayload> {
  const cursor = now.toISOString();
  const changed = since ? { gt: since } : undefined;
  const statsFrom = new Date(now.getTime() - 14 * 864e5);

  const [enrollments, lessonProgress, cards, learners, dailyStats, cardIds] = await Promise.all([
    prisma.bookEnrollment.findMany({ where: { profileId } }),
    prisma.lessonProgress.findMany({ where: { enrollment: { profileId }, updatedAt: changed } }),
    prisma.userCard.findMany({
      where: { learner: { profileId }, updatedAt: changed },
      include: { word: { select: { lemma: true, translation: true, example: true, audioUrl: true } } },
    }),
    prisma.languageLearner.findMany({ where: { profileId } }),
    prisma.dailyStat.findMany({ where: { learner: { profileId }, day: { gte: statsFrom } } }),
    prisma.userCard.findMany({ where: { learner: { profileId } }, select: { id: true } }),
  ]);

  return {
    cursor,
    cardIds: cardIds.map((c) => c.id),
    enrollments: enrollments.map((e) => ({
      id: e.id, editionId: e.editionId, startedAt: e.startedAt.toISOString(), completedAt: iso(e.completedAt),
    })),
    lessonProgress: lessonProgress.map((p) => ({
      id: p.id, enrollmentId: p.enrollmentId, lessonId: p.lessonId, stepIndex: p.stepIndex,
      unlockedAt: iso(p.unlockedAt), completedAt: iso(p.completedAt), bestScore: p.bestScore, updatedAt: p.updatedAt.toISOString(),
    })),
    cards: cards.map((c) => ({
      id: c.id, learnerId: c.learnerId, wordId: c.wordId, word: c.word, customFront: c.customFront, customBack: c.customBack,
      source: c.source, state: c.state, stability: c.stability, difficulty: c.difficulty, due: c.due.toISOString(),
      reps: c.reps, lapses: c.lapses, lastReview: iso(c.lastReview), updatedAt: c.updatedAt.toISOString(),
    })),
    learners: learners.map((l) => {
      const last = l.lastActiveOn?.toISOString().slice(0, 10) ?? null;
      const s = currentStreak({ streak: l.streakDays, freeze: l.streakFreeze, last }, dayOf(now));
      return { id: l.id, languageCode: l.languageCode, level: l.level, xpTotal: l.xpTotal, streakDays: s.streak, streakFreeze: s.freeze };
    }),
    dailyStats: dailyStats.map((s) => ({
      learnerId: s.learnerId, day: s.day.toISOString().slice(0, 10), xp: s.xp, cardsReviewed: s.cardsReviewed, minutes: s.minutes,
    })),
  };
}
