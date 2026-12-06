import { nextCardState, type RatingValue } from "@tilchi/srs";
import type { ItemAnswer } from "@tilchi/content-schema";
import type { SyncOpInput } from "@/lib/sync/ops";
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
  a: { enrollmentId: string; lessonId: string; stepId: string; itemIndex?: number; answer: ItemAnswer },
  now = new Date(),
) {
  const op: SyncOpInput = { id: uuid(), type: "attempt", createdAt: nowIso(now), itemIndex: a.itemIndex ?? 0, ...a };
  await db.transaction("rw", db.attempts, db.outbox, async () => {
    await db.attempts.add({ id: op.id, enrollmentId: a.enrollmentId, lessonId: a.lessonId, stepId: a.stepId, itemIndex: a.itemIndex ?? 0, answer: a.answer, createdAt: nowIso(now) });
    await db.outbox.add(outboxRow(op, now));
  });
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
  await db.transaction("rw", db.cards, db.reviewLogs, db.outbox, async () => {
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
    await db.reviewLogs.add({ id: op.id, cardId, rating, reviewedAt: nowIso(now) });
    await db.outbox.add(outboxRow(op, now));
  });
}

export async function recordDaily(
  db: TilchiDb,
  learnerId: string,
  delta: { xp?: number; cardsReviewed?: number; minutes?: number },
  now = new Date(),
) {
  const day = nowIso(now).slice(0, 10);
  const d = { xp: delta.xp ?? 0, cardsReviewed: delta.cardsReviewed ?? 0, minutes: delta.minutes ?? 0 };
  await db.transaction("rw", db.dailyStats, db.outbox, async () => {
    const cur = (await db.dailyStats.get([learnerId, day])) ?? { learnerId, day, xp: 0, cardsReviewed: 0, minutes: 0 };
    await db.dailyStats.put({ ...cur, xp: cur.xp + d.xp, cardsReviewed: cur.cardsReviewed + d.cardsReviewed, minutes: cur.minutes + d.minutes });
    const op: SyncOpInput = { id: uuid(), type: "daily", createdAt: nowIso(now), learnerId, day, ...d };
    await db.outbox.add(outboxRow(op, now));
  });
}
