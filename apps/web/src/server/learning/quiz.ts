import type { Prisma } from "@tilchi/db";
import { quizPrivate } from "@tilchi/content-schema";
import { dayOf } from "@/lib/day";
import { addLessonCards } from "../srs/cards";
import { addActivity, learnerFor } from "./activity";

type Tx = Prisma.TransactionClient;

export interface QuizRunResult {
  runId: string;
  score: number; // 0..1
  passed: boolean;
  correct: boolean[]; // per item, revealed only once the whole run is answered
}

type Attempt = { stepId: string; answer: Prisma.JsonValue; isCorrect: boolean | null };
const meta = (a: Attempt) => a.answer as { itemIndex: number; runId?: string };

/** Score of one run, or null while any item is still unanswered. */
function runScore(attempts: Attempt[], runId: string, items: number): { score: number; correct: boolean[] } | null {
  const correct: (boolean | undefined)[] = Array.from({ length: items });
  for (const a of attempts) {
    const m = meta(a);
    if (m.runId === runId && m.itemIndex < items) correct[m.itemIndex] = a.isCorrect === true;
  }
  if (correct.includes(undefined)) return null;
  return { score: correct.filter(Boolean).length / items, correct: correct as boolean[] };
}

async function quizSteps(tx: Tx, lessonId: string) {
  const steps = await tx.lessonStep.findMany({ where: { lessonId, type: "quiz" } });
  return steps.map((s) => ({ id: s.id, items: quizPrivate.parse(s.payload).items.length }));
}

const passes = (score: number, passScore: number) => score >= passScore - 1e-9;

/** Feedback for a finished run (read only). Null while it is incomplete. */
export async function quizRunResult(
  tx: Tx,
  enrollmentId: string,
  lessonId: string,
  stepId: string,
  runId: string,
): Promise<QuizRunResult | null> {
  const [lesson, steps, attempts] = await Promise.all([
    tx.lesson.findUniqueOrThrow({ where: { id: lessonId }, select: { passScore: true } }),
    quizSteps(tx, lessonId),
    tx.attemptLog.findMany({ where: { enrollmentId, stepId }, select: { stepId: true, answer: true, isCorrect: true } }),
  ]);
  const step = steps.find((s) => s.id === stepId);
  const run = step && runScore(attempts, runId, step.items);
  return run ? { runId, passed: passes(run.score, lesson.passScore), ...run } : null;
}

/**
 * Recompute a lesson from its quiz attempts. This is the only place that sets bestScore,
 * completedAt and unlocks the next lesson. A lesson is passed when every quiz step has a
 * complete run at or above passScore.
 */
export async function evaluateLesson(
  tx: Tx,
  args: { profileId: string; enrollmentId: string; lessonId: string; at: Date; now: Date; touched: Set<string> },
) {
  const { enrollmentId, lessonId, now } = args;
  const lesson = await tx.lesson.findUniqueOrThrow({
    where: { id: lessonId },
    select: {
      passScore: true,
      xpReward: true,
      chapter: { select: { editionId: true, edition: { select: { book: { select: { languageCode: true } } } } } },
    },
  });
  const steps = await quizSteps(tx, lessonId);
  const attempts = await tx.attemptLog.findMany({
    where: { enrollmentId, stepId: { in: steps.map((s) => s.id) } },
    select: { stepId: true, answer: true, isCorrect: true },
  });

  const best: number[] = [];
  for (const step of steps) {
    const own = attempts.filter((a) => a.stepId === step.id);
    const runs = [...new Set(own.map((a) => meta(a).runId).filter((r): r is string => !!r))];
    const scores = runs.map((r) => runScore(own, r, step.items)?.score).filter((s): s is number => s !== undefined);
    if (!scores.length) return;
    best.push(Math.max(...scores));
  }
  if (!best.length) return;

  const score = best.reduce((a, b) => a + b, 0) / best.length;
  const where = { enrollmentId_lessonId: { enrollmentId, lessonId } };
  const progress = await tx.lessonProgress.findUniqueOrThrow({ where });
  if (progress.bestScore === null || score > progress.bestScore) {
    await tx.lessonProgress.update({ where, data: { bestScore: score } });
  }

  const learnerId = await learnerFor(tx, args.profileId, lesson.chapter.edition.book.languageCode);
  args.touched.add(learnerId);
  if (progress.completedAt || !best.every((s) => passes(s, lesson.passScore))) return;

  await tx.lessonProgress.update({ where, data: { completedAt: args.at } });
  await addActivity(tx, learnerId, dayOf(args.at), { xp: lesson.xpReward });
  await addLessonCards(tx, learnerId, lessonId, now);

  const lessons = await tx.lesson.findMany({
    where: { status: "PUBLISHED", chapter: { editionId: lesson.chapter.editionId } },
    orderBy: [{ chapter: { order: "asc" } }, { order: "asc" }],
    select: { id: true },
  });
  const next = lessons[lessons.findIndex((l) => l.id === lessonId) + 1];
  if (next) {
    const nextWhere = { enrollmentId_lessonId: { enrollmentId, lessonId: next.id } };
    await tx.lessonProgress.upsert({ where: nextWhere, create: { enrollmentId, lessonId: next.id, unlockedAt: now }, update: {} });
    await tx.lessonProgress.updateMany({ where: { enrollmentId, lessonId: next.id, unlockedAt: null }, data: { unlockedAt: now } });
  }

  const done = await tx.lessonProgress.count({
    where: { enrollmentId, completedAt: { not: null }, lessonId: { in: lessons.map((l) => l.id) } },
  });
  if (done === lessons.length) {
    await tx.bookEnrollment.updateMany({ where: { id: enrollmentId, completedAt: null }, data: { completedAt: args.at } });
  }
}
