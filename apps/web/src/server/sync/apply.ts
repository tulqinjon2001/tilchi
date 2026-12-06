import { prisma, type Prisma } from "@tilchi/db";
import { gradeItem, privatePayload, type ItemPrivate, type StepType } from "@tilchi/content-schema";
import { replayCard } from "@tilchi/srs";
import { syncOp, type OpResult, type SyncOp } from "@/lib/sync/ops";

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

async function applyAttempt(tx: Tx, profileId: string, op: Op<"attempt">, now: Date) {
  const enrollment = await ownedEnrollment(tx, profileId, op.enrollmentId);
  await unlockedProgress(tx, enrollment.id, op.lessonId);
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

  await tx.attemptLog.create({
    data: {
      id: op.id,
      enrollmentId: enrollment.id,
      lessonId: op.lessonId,
      stepId: op.stepId,
      answer: { itemIndex: op.itemIndex, ...op.answer },
      isCorrect: gradeItem(item, op.answer), // server grades; the client has no say
      mistakeTags: [],
      createdAt: clampPast(op.createdAt, now),
    },
  });
}

async function applyStep(tx: Tx, profileId: string, op: Op<"step">) {
  const enrollment = await ownedEnrollment(tx, profileId, op.enrollmentId);
  const progress = await unlockedProgress(tx, enrollment.id, op.lessonId);
  const lesson = await tx.lesson.findFirst({
    where: { id: op.lessonId, chapter: { editionId: enrollment.editionId } },
    select: { _count: { select: { steps: true } } },
  });
  if (!lesson) throw new Reject("lesson_not_found");
  if (op.stepIndex >= lesson._count.steps) throw new Reject("step_out_of_range");
  // Highest stepIndex wins, whatever order ops arrive in. Atomic: no read-modify-write.
  await tx.lessonProgress.updateMany({
    where: { id: progress.id, stepIndex: { lt: op.stepIndex } },
    data: { stepIndex: op.stepIndex },
  });
}

async function applyReview(tx: Tx, profileId: string, op: Op<"review">, now: Date) {
  const card = await tx.userCard.findFirst({ where: { id: op.cardId, learner: { profileId } }, select: { id: true } });
  if (!card) throw new Reject("card_not_found");
  const reviewedAt = new Date(op.reviewedAt);
  if (reviewedAt.getTime() > now.getTime() + FUTURE_SKEW_MS) throw new Reject("future");

  // Serialize concurrent syncs touching the same card, so each replay sees every committed log.
  await tx.$queryRaw`SELECT id FROM "UserCard" WHERE id = ${card.id} FOR UPDATE`;
  await tx.reviewLog.createMany({
    data: [{ id: op.id, cardId: card.id, rating: op.rating, reviewedAt }],
    skipDuplicates: true,
  });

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
  const day = new Date(`${op.day}T00:00:00.000Z`);
  if (Number.isNaN(day.getTime()) || Math.abs(day.getTime() - now.getTime()) > DAY_WINDOW_MS + 864e5)
    throw new Reject("bad_day");
  await tx.dailyStat.upsert({
    where: { learnerId_day: { learnerId: learner.id, day } },
    create: { learnerId: learner.id, day, xp: op.xp, cardsReviewed: op.cardsReviewed, minutes: op.minutes },
    update: {
      xp: { increment: op.xp },
      cardsReviewed: { increment: op.cardsReviewed },
      minutes: { increment: op.minutes },
    },
  });
}

/**
 * Apply client ops one by one, each in its own transaction together with its SyncOp
 * claim: an op is applied at most once (replays return "duplicate"), and a rejected op
 * leaves no trace. One bad op never blocks the rest of the batch.
 */
export async function applyOps(profileId: string, rawOps: unknown[], now = new Date()): Promise<OpResult[]> {
  const results: OpResult[] = [];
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
            case "attempt": await applyAttempt(tx, profileId, op, now); break;
            case "step": await applyStep(tx, profileId, op); break;
            case "review": await applyReview(tx, profileId, op, now); break;
            case "daily": await applyDaily(tx, profileId, op, now); break;
          }
          return "applied" as const;
        },
        { timeout: 15_000 },
      );
      results.push({ id: op.id, status });
    } catch (e) {
      if (e instanceof Reject) results.push({ id: op.id, status: "rejected", reason: e.reason });
      else throw e;
    }
  }
  return results;
}
