import { prisma, type Prisma } from "@tilchi/db";
import { gradeItem, privatePayload, type ItemPrivate, type StepType } from "@tilchi/content-schema";
import { checkDrill } from "@tilchi/lang-ru/drill";
import { replayCard } from "@tilchi/srs";
import { syncOp, type OpResult, type SyncOp } from "@/lib/sync/ops";
import { dayBounds, dayDate, dayOf } from "@/lib/day";
import { addActivity, learnerFor } from "../learning/activity";
import { addLessonCards } from "../srs/cards";
import { awardAchievements } from "../learning/achievements";
import { evaluateLesson, quizRunResult } from "../learning/quiz";

type Tx = Prisma.TransactionClient;
type Op<T extends SyncOp["type"]> = Extract<SyncOp, { type: T }>;

class Reject extends Error {
  constructor(public reason: string) {
    super(reason);
  }
}

const FUTURE_SKEW_MS = 5 * 60_000;
const DAY_WINDOW_MS = 2 * 864e5; // tolerate time zones, reject made-up days

function clampPast(iso: string, now: Date): Date {
  const d = new Date(iso);
  return d.getTime() > now.getTime() + FUTURE_SKEW_MS ? now : d;
}

/** Enrollment owned by this profile, else reject. */
async function ownedEnrollment(tx: Tx, profileId: string, enrollmentId: string) {
  const e = await tx.bookEnrollment.findFirst({ where: { id: enrollmentId, profileId } });
  if (!e) throw new Reject("enrollment_not_found");
  return e;
}

/** The learner must have the lesson unlocked; only the server ever sets unlockedAt. */
async function unlockedProgress(tx: Tx, enrollmentId: string, lessonId: string) {
  const p = await tx.lessonProgress.findUnique({ where: { enrollmentId_lessonId: { enrollmentId, lessonId } } });
  if (!p?.unlockedAt) throw new Reject("locked");
  return p;
}

async function applyAttempt(tx: Tx, profileId: string, op: Op<"attempt">, now: Date, touched: Set<string>) {
  const enrollment = await ownedEnrollment(tx, profileId, op.enrollmentId);
  const progress = await unlockedProgress(tx, enrollment.id, op.lessonId);
  const step = await tx.lessonStep.findFirst({
    where: { id: op.stepId, lessonId: op.lessonId, lesson: { chapter: { editionId: enrollment.editionId } } },
  });
  if (!step) throw new Reject("step_not_found");

  const type = step.type as StepType;
  if (type !== "exercise" && type !== "quiz" && type !== "listen") throw new Reject("not_gradable");
  const payload = privatePayload[type].safeParse(step.payload);
  if (!payload.success) throw new Reject("step_invalid");
  const data = payload.data as { item?: ItemPrivate; items?: ItemPrivate[] };
  const items = data.items ?? (data.item ? [data.item] : []);
  const item = items[op.itemIndex];
  if (!item) throw new Reject("item_not_found");

  const inRun = type === "quiz" && op.runId;
  if (inRun) {
    // Serialize one lesson's quiz, so two devices cannot answer the same item of a run twice
    // and the last two answers of a run still see each other.
    await tx.$queryRaw`SELECT id FROM "LessonProgress" WHERE id = ${progress.id} FOR UPDATE`;
    const before = await tx.attemptLog.findMany({ where: { enrollmentId: enrollment.id, stepId: op.stepId }, select: { answer: true } });
    const taken = before.some((a) => {
      const m = a.answer as { runId?: string; itemIndex: number };
      return m.runId === op.runId && m.itemIndex === op.itemIndex;
    });
    if (taken) throw new Reject("already_answered"); // a run's answers are final
  }

  const at = clampPast(op.createdAt, now);
  await tx.attemptLog.create({
    data: {
      id: op.id,
      enrollmentId: enrollment.id,
      lessonId: op.lessonId,
      stepId: op.stepId,
      answer: { itemIndex: op.itemIndex, ...(inRun ? { runId: op.runId } : {}), ...op.answer },
      isCorrect: gradeItem(item, op.answer), // server grades; the client has no say
      mistakeTags: [],
      createdAt: at,
    },
  });
  if (inRun) await evaluateLesson(tx, { profileId, enrollmentId: enrollment.id, lessonId: op.lessonId, at, now, touched });
}

/** What the learner may be told about an attempt (also for a resent, already applied op). */
async function attemptFeedback(profileId: string, opId: string): Promise<Pick<OpResult, "correct" | "quiz">> {
  const a = await prisma.attemptLog.findFirst({ where: { id: opId, enrollment: { profileId } } });
  if (!a) return {};
  const step = await prisma.lessonStep.findUnique({ where: { id: a.stepId }, select: { type: true } });
  // Quiz answers are only revealed for a whole finished run, never one by one.
  if (step?.type !== "quiz") return { correct: a.isCorrect === true };
  const { runId } = a.answer as { runId?: string };
  if (!runId) return {};
  const quiz = await quizRunResult(prisma, a.enrollmentId, a.lessonId, a.stepId, runId);
  return quiz ? { quiz } : {};
}

async function applyStep(tx: Tx, profileId: string, op: Op<"step">, now: Date) {
  const enrollment = await ownedEnrollment(tx, profileId, op.enrollmentId);
  const progress = await unlockedProgress(tx, enrollment.id, op.lessonId);
  const lesson = await tx.lesson.findFirst({
    where: { id: op.lessonId, chapter: { editionId: enrollment.editionId } },
    select: {
      steps: { orderBy: { order: "asc" }, select: { type: true } },
      chapter: { select: { edition: { select: { book: { select: { languageCode: true } } } } } },
    },
  });
  if (!lesson) throw new Reject("lesson_not_found");
  if (op.stepIndex >= lesson.steps.length) throw new Reject("step_out_of_range");
  // Highest stepIndex wins, whatever order ops arrive in. Atomic: no read-modify-write.
  await tx.lessonProgress.updateMany({
    where: { id: progress.id, stepIndex: { lt: op.stepIndex } },
    data: { stepIndex: op.stepIndex },
  });
  // Reaching the new words puts them into the learner's review cards.
  const vocab = lesson.steps.findIndex((s) => s.type === "vocab");
  if (vocab >= 0 && op.stepIndex >= vocab) {
    const learnerId = await learnerFor(tx, profileId, lesson.chapter.edition.book.languageCode);
    await addLessonCards(tx, learnerId, op.lessonId, now);
  }
}

async function applyReview(tx: Tx, profileId: string, op: Op<"review">, now: Date, touched: Set<string>) {
  const card = await tx.userCard.findFirst({ where: { id: op.cardId, learner: { profileId } }, select: { id: true, learnerId: true } });
  if (!card) throw new Reject("card_not_found");
  const reviewedAt = new Date(op.reviewedAt);
  if (reviewedAt.getTime() > now.getTime() + FUTURE_SKEW_MS) throw new Reject("future");

  // Serialize concurrent syncs touching the same card, so each replay sees every committed log.
  await tx.$queryRaw`SELECT id FROM "UserCard" WHERE id = ${card.id} FOR UPDATE`;
  const day = dayOf(reviewedAt);
  const { from, to } = dayBounds(day);
  const seenToday = await tx.reviewLog.count({ where: { cardId: card.id, reviewedAt: { gte: from, lt: to } } });
  const added = await tx.reviewLog.createMany({
    data: [{ id: op.id, cardId: card.id, rating: op.rating, reviewedAt }],
    skipDuplicates: true,
  });
  if (added.count) {
    // 1 XP per card per day: repeating one card cannot farm XP.
    await addActivity(tx, card.learnerId, day, { xp: seenToday ? 0 : 1, cardsReviewed: 1 });
    touched.add(card.learnerId);
  }

  // ReviewLog is append-only; card state is always derived from it.
  const logs = await tx.reviewLog.findMany({ where: { cardId: card.id }, select: { rating: true, reviewedAt: true } });
  const events = logs.map((l) => ({ rating: l.rating as 1 | 2 | 3 | 4, reviewedAt: l.reviewedAt }));
  const first = events.reduce((a, b) => (a.reviewedAt < b.reviewedAt ? a : b)).reviewedAt;
  const s = replayCard(events, first);
  await tx.userCard.update({
    where: { id: card.id },
    data: {
      state: s.state, stability: s.stability, difficulty: s.difficulty, due: s.due,
      reps: s.reps, lapses: s.lapses, lastReview: s.lastReview,
    },
  });
}

async function applyDaily(tx: Tx, profileId: string, op: Op<"daily">, now: Date) {
  const learner = await tx.languageLearner.findFirst({ where: { id: op.learnerId, profileId }, select: { id: true } });
  if (!learner) throw new Reject("learner_not_found");
  const day = dayDate(op.day);
  if (Number.isNaN(day.getTime()) || Math.abs(day.getTime() - now.getTime()) > DAY_WINDOW_MS + 864e5)
    throw new Reject("bad_day");
  await addActivity(tx, learner.id, op.day, { minutes: op.minutes }); // XP is never taken from the client
}

/** XP a learner can earn from grammar drills in one day, so that repeating them cannot farm XP. */
export const DRILL_XP_PER_DAY = 20;

async function applyDrill(tx: Tx, profileId: string, op: Op<"drill">, now: Date, touched: Set<string>) {
  const learner = await tx.languageLearner.findFirst({ where: { id: op.learnerId, profileId, languageCode: "ru" }, select: { id: true } });
  if (!learner) throw new Reject("learner_not_found");
  // The same question answered twice counts once.
  const right = new Set(op.answers.filter((a) => checkDrill(a.ref, a.text)).map((a) => JSON.stringify(a.ref)));
  const day = dayOf(clampPast(op.createdAt, now));

  // Serialize this learner's drills, so two devices cannot both spend the same allowance.
  await tx.$queryRaw`SELECT id FROM "LanguageLearner" WHERE id = ${learner.id} FOR UPDATE`;
  const spent = (await tx.drillRun.aggregate({ where: { learnerId: learner.id, day: dayDate(day) }, _sum: { xp: true } }))._sum.xp ?? 0;
  const xp = Math.max(0, Math.min(right.size, DRILL_XP_PER_DAY - spent));
  await tx.drillRun.create({ data: { id: op.id, learnerId: learner.id, day: dayDate(day), correct: right.size, total: op.answers.length, xp } });
  await addActivity(tx, learner.id, day, { xp });
  touched.add(learner.id);
}

/**
 * Apply client ops one by one, each in its own transaction together with its SyncOp
 * claim: an op is applied at most once (replays return "duplicate"), and a rejected op
 * leaves no trace. One bad op never blocks the rest of the batch.
 */
export async function applyOps(profileId: string, rawOps: unknown[], now = new Date()): Promise<OpResult[]> {
  const results: OpResult[] = [];
  const touched = new Set<string>(); // learners whose achievements may have changed
  for (const raw of rawOps) {
    const parsed = syncOp.safeParse(raw);
    if (!parsed.success) {
      const id = typeof (raw as { id?: unknown })?.id === "string" ? (raw as { id: string }).id : "?";
      results.push({ id, status: "rejected", reason: "invalid" });
      continue;
    }
    const op = parsed.data;
    try {
      const status = await prisma.$transaction(
        async (tx) => {
          const claim = await tx.syncOp.createMany({ data: [{ id: op.id, profileId, type: op.type }], skipDuplicates: true });
          if (claim.count === 0) return "duplicate" as const;
          switch (op.type) {
            case "attempt": await applyAttempt(tx, profileId, op, now, touched); break;
            case "step": await applyStep(tx, profileId, op, now); break;
            case "review": await applyReview(tx, profileId, op, now, touched); break;
            case "daily": await applyDaily(tx, profileId, op, now); break;
            case "drill": await applyDrill(tx, profileId, op, now, touched); break;
          }
          return "applied" as const;
        },
        { timeout: 15_000 },
      );
      results.push({ id: op.id, status, ...(op.type === "attempt" ? await attemptFeedback(profileId, op.id) : {}) });
    } catch (e) {
      if (e instanceof Reject) results.push({ id: op.id, status: "rejected", reason: e.reason });
      else throw e;
    }
  }
  for (const learnerId of touched) await awardAchievements(learnerId);
  return results;
}
