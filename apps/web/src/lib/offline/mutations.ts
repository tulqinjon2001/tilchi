import { nextCardState, type RatingValue } from "@tilchi/srs";
import type { ItemAnswer } from "@tilchi/content-schema";
import type { SyncOpInput } from "@/lib/sync/ops";
import { dayOf } from "@/lib/day";
import type { TilchiDb, OutboxRow } from "./db";

/**
 * Every user action writes the local mirror AND an outbox row in ONE Dexie transaction,
 * so the UI updates instantly offline and nothing is lost if the tab dies mid-way.
 * Locally we only *predict*: unlock/complete state and grades come back from the server.
 */
const uuid = () => crypto.randomUUID();
const nowIso = (now: Date) => now.toISOString();

function outboxRow(op: SyncOpInput, now: Date): OutboxRow {
  return { id: op.id, type: op.type, op, createdAt: now.getTime(), status: "pending", tries: 0 };
}

export async function recordAttempt(
  db: TilchiDb,
  a: { enrollmentId: string; lessonId: string; stepId: string; itemIndex?: number; runId?: string; answer: ItemAnswer },
  now = new Date(),
) {
  const op: SyncOpInput = { id: uuid(), type: "attempt", createdAt: nowIso(now), itemIndex: a.itemIndex ?? 0, ...a };
  await db.transaction("rw", db.attempts, db.outbox, async () => {
    await db.attempts.add({ id: op.id, enrollmentId: a.enrollmentId, lessonId: a.lessonId, stepId: a.stepId, itemIndex: a.itemIndex ?? 0, runId: a.runId, answer: a.answer, createdAt: nowIso(now) });

    await db.outbox.add(outboxRow(op, now));
  });
  return op.id;
}

/** Returns false if the lesson isn't unlocked locally (nothing is queued). */
export async function recordStep(db: TilchiDb, enrollmentId: string, lessonId: string, stepIndex: number, now = new Date()) {
  return db.transaction("rw", db.lessonProgress, db.outbox, async () => {
    const row = await db.lessonProgress.where("[enrollmentId+lessonId]").equals([enrollmentId, lessonId]).first();
    if (!row?.unlockedAt) return false;
    if (stepIndex <= row.stepIndex) return true; // never moves backwards, nothing to send
    await db.lessonProgress.update(row.id, { stepIndex });
    const op: SyncOpInput = { id: uuid(), type: "step", createdAt: nowIso(now), enrollmentId, lessonId, stepIndex };
    await db.outbox.add(outboxRow(op, now));
    return true;
  });
}

export async function recordReview(db: TilchiDb, cardId: string, rating: RatingValue, now = new Date()) {
  await db.transaction("rw", db.cards, db.reviewLogs, db.dailyStats, db.outbox, async () => {
    const card = await db.cards.get(cardId);
    if (!card) throw new Error("unknown card");
    // Instant local scheduling; the server recomputes the same state from the log.
    const next = nextCardState(
      { ...card, due: new Date(card.due), lastReview: card.lastReview ? new Date(card.lastReview) : null },
      rating,
      now,
    );
    await db.cards.update(cardId, { ...next, due: next.due.toISOString(), lastReview: next.lastReview?.toISOString() ?? null });
    const op: SyncOpInput = { id: uuid(), type: "review", createdAt: nowIso(now), cardId, rating, reviewedAt: nowIso(now) };
    const day = dayOf(now);
    const seenToday = await db.reviewLogs.where("cardId").equals(cardId).filter((r) => dayOf(new Date(r.reviewedAt)) === day).count();
    await db.reviewLogs.add({ id: op.id, cardId, rating, reviewedAt: nowIso(now) });
    const stat = (await db.dailyStats.get([card.learnerId, day])) ?? { learnerId: card.learnerId, day, xp: 0, cardsReviewed: 0, minutes: 0 };
    await db.dailyStats.put({ ...stat, xp: stat.xp + (seenToday ? 0 : 1), cardsReviewed: stat.cardsReviewed + 1 });
    await db.outbox.add(outboxRow(op, now));
  });
}

/** One finished grammar drill. Its XP has a daily limit that only the server knows, so none is predicted here. */
export async function recordDrill(db: TilchiDb, learnerId: string, answers: Extract<SyncOpInput, { type: "drill" }>["answers"], now = new Date()) {
  const op: SyncOpInput = { id: uuid(), type: "drill", createdAt: nowIso(now), learnerId, answers };
  await db.outbox.add(outboxRow(op, now));
}

/** Study time only: XP and review counters come from the server (and recordReview's prediction). */
export async function recordDaily(db: TilchiDb, learnerId: string, minutes: number, now = new Date()) {
  const day = dayOf(now);
  await db.transaction("rw", db.dailyStats, db.outbox, async () => {
    const cur = (await db.dailyStats.get([learnerId, day])) ?? { learnerId, day, xp: 0, cardsReviewed: 0, minutes: 0 };
    await db.dailyStats.put({ ...cur, minutes: cur.minutes + minutes });
    const op: SyncOpInput = { id: uuid(), type: "daily", createdAt: nowIso(now), learnerId, day, minutes };
    await db.outbox.add(outboxRow(op, now));
  });
}
