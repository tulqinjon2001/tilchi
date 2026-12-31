import { prisma } from "@tilchi/db";
import type { PullPayload } from "@/lib/sync/ops";
import { dayOf } from "@/lib/day";
import { currentStreak } from "../learning/streak";

const iso = (d: Date | null) => (d ? d.toISOString() : null);

/** Grouped by kind, easiest first: the order the progress screen lists them in. */
const KINDS = ["lessons", "chapters", "books", "quiz_score", "streak", "xp", "reviews", "placement"];
function sortCatalog(rows: { code: string; title: string; description: string; rule: unknown }[]) {
  const key = (r: unknown) => {
    const { type, value } = r as { type: string; value: number };
    return KINDS.indexOf(type) * 1e6 + value;
  };
  return [...rows].sort((a, b) => key(a.rule) - key(b.rule)).map(({ code, title, description }) => ({ code, title, description }));
}

/**
 * Snapshot of server-owned progress for one profile. `since` is the cursor from the
 * previous pull. The new cursor is taken BEFORE querying, so a row written while we
 * read is simply sent again next time (client upserts are idempotent).
 */
export async function pullState(profileId: string, since: Date | null, now = new Date()): Promise<PullPayload> {
  const cursor = now.toISOString();
  const changed = since ? { gt: since } : undefined;
  const statsFrom = new Date(now.getTime() - 35 * 864e5);

  const [enrollments, lessonProgress, cards, learners, dailyStats, cardIds, catalog, unlocked] = await Promise.all([
    prisma.bookEnrollment.findMany({
      where: { profileId },
      include: {
        edition: {
          select: {
            book: { select: { title: true, slug: true, languageCode: true, coverUrl: true } },
            chapters: {
              orderBy: { order: "asc" },
              select: { title: true, lessons: { where: { status: "PUBLISHED" }, orderBy: { order: "asc" }, select: { id: true, title: true } } },
            },
          },
        },
      },
    }),
    prisma.lessonProgress.findMany({ where: { enrollment: { profileId }, updatedAt: changed } }),
    prisma.userCard.findMany({
      where: { learner: { profileId }, updatedAt: changed },
      include: { word: { select: { lemma: true, translation: true, example: true, audioUrl: true } } },
    }),
    prisma.languageLearner.findMany({ where: { profileId } }),
    prisma.dailyStat.findMany({ where: { learner: { profileId }, day: { gte: statsFrom } } }),
    prisma.userCard.findMany({ where: { learner: { profileId } }, select: { id: true } }),
    prisma.achievement.findMany(),
    prisma.userAchievement.findMany({ where: { learner: { profileId } } }),
  ]);

  return {
    cursor,
    cardIds: cardIds.map((c) => c.id),
    achievements: {
      catalog: sortCatalog(catalog),
      unlocked: unlocked.map((u) => ({ learnerId: u.learnerId, code: u.code, unlockedAt: u.unlockedAt.toISOString() })),
    },
    enrollments: enrollments.map((e) => ({
      id: e.id, editionId: e.editionId, startedAt: e.startedAt.toISOString(), completedAt: iso(e.completedAt),
      book: e.edition.book,
      lessons: e.edition.chapters.reduce((n, c) => n + c.lessons.length, 0),
      outline: e.edition.chapters,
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
      return { id: l.id, languageCode: l.languageCode, level: l.level, xpTotal: l.xpTotal, streakDays: s.streak, streakFreeze: s.freeze, placed: l.placementAt !== null };
    }),
    dailyStats: dailyStats.map((s) => ({
      learnerId: s.learnerId, day: s.day.toISOString().slice(0, 10), xp: s.xp, cardsReviewed: s.cardsReviewed, minutes: s.minutes,
    })),
  };
}
