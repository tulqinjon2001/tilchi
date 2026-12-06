import type { TilchiDb, OutboxRow } from "./db";
import { MAX_OPS_PER_REQUEST, type PullPayload, type SyncResponse } from "@/lib/sync/ops";

export class AuthError extends Error {}
export class NetworkError extends Error {}

export interface SyncDeps {
  fetch?: typeof fetch;
  url?: string;
}

const CURSOR = "cursor";
const MAX_ROUNDS = 5;

/**
 * Merge a server snapshot into the local mirror. Rules (each has a test):
 *  - lessonProgress: stepIndex = max(local, server); unlock/complete/score come from the server.
 *  - cards: the server wins, EXCEPT cards with a pending review (our newer local state would flicker back).
 *  - dailyStats: server total + our still-unsent deltas, so numbers never dip while offline.
 *  - enrollments / learners: server wins (the client never writes them).
 */
export async function applyPull(db: TilchiDb, pull: PullPayload) {
  await db.transaction("rw", [db.enrollments, db.lessonProgress, db.cards, db.learners, db.dailyStats, db.outbox, db.meta], async () => {
    const pending = await db.outbox.where("status").equals("pending").toArray();
    const protectedCards = new Set(pending.filter((o) => o.op.type === "review").map((o) => (o.op as { cardId: string }).cardId));
    const unsentDaily = new Map<string, { xp: number; cardsReviewed: number; minutes: number }>();
    for (const o of pending) {
      if (o.op.type !== "daily") continue;
      const k = `${o.op.learnerId}|${o.op.day}`;
      const cur = unsentDaily.get(k) ?? { xp: 0, cardsReviewed: 0, minutes: 0 };
      unsentDaily.set(k, {
        xp: cur.xp + (o.op.xp ?? 0), cardsReviewed: cur.cardsReviewed + (o.op.cardsReviewed ?? 0), minutes: cur.minutes + (o.op.minutes ?? 0),
      });
    }

    await db.enrollments.bulkPut(pull.enrollments);
    await db.learners.bulkPut(pull.learners);

    for (const p of pull.lessonProgress) {
      const local = await db.lessonProgress.where("[enrollmentId+lessonId]").equals([p.enrollmentId, p.lessonId]).first();
      if (local && local.id !== p.id) await db.lessonProgress.delete(local.id);
      await db.lessonProgress.put({ ...p, stepIndex: Math.max(p.stepIndex, local?.stepIndex ?? 0) });
    }

    await db.cards.bulkPut(pull.cards.filter((c) => !protectedCards.has(c.id)));

    for (const s of pull.dailyStats) {
      const extra = unsentDaily.get(`${s.learnerId}|${s.day}`);
      await db.dailyStats.put({
        ...s,
        xp: s.xp + (extra?.xp ?? 0), cardsReviewed: s.cardsReviewed + (extra?.cardsReviewed ?? 0), minutes: s.minutes + (extra?.minutes ?? 0),
      });
    }

    await db.meta.put({ key: CURSOR, value: pull.cursor });
  });
}

async function postSync(db: TilchiDb, profileId: string, ops: OutboxRow[], deps: SyncDeps): Promise<SyncResponse> {
  const f = deps.fetch ?? fetch;
  const since = ((await db.meta.get(CURSOR))?.value as string | undefined) ?? null;
  let res: Response;
  try {
    res = await f(deps.url ?? "/api/sync", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profileId, ops: ops.map((o) => o.op), since }),
    });
  } catch (e) {
    throw new NetworkError(String(e));
  }
  if (res.status === 401 || res.status === 403) throw new AuthError(String(res.status));
  if (!res.ok) throw new NetworkError(`HTTP ${res.status}`);
  return (await res.json()) as SyncResponse;
}

/**
 * Push pending ops (oldest first, in batches) then pull. Safe to call anytime and to
 * retry: if a response is lost, the resend comes back as "duplicate" and is cleared.
 */
export async function syncOnce(db: TilchiDb, profileId: string, deps: SyncDeps = {}) {
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const batch = await db.outbox.where("status").equals("pending").sortBy("createdAt");
    const slice = batch.slice(0, MAX_OPS_PER_REQUEST);
    let data: SyncResponse;
    try {
      data = await postSync(db, profileId, slice, deps);
    } catch (e) {
      if (e instanceof NetworkError) await db.outbox.bulkPut(slice.map((o) => ({ ...o, tries: o.tries + 1 })));
      throw e;
    }
    await db.transaction("rw", db.outbox, async () => {
      for (const r of data.results) {
        if (r.status === "rejected") await db.outbox.update(r.id, { status: "rejected", reason: r.reason });
        else await db.outbox.delete(r.id); // applied or duplicate: the server has it
      }
    });
    await applyPull(db, data.pull);
    if (batch.length <= MAX_OPS_PER_REQUEST) return;
  }
}

/** Sync on start, when the connection returns, when the tab becomes visible, and every 30 s. */
export function startSyncLoop(db: TilchiDb, profileId: string, deps: SyncDeps = {}) {
  let running = false;
  const tick = async () => {
    if (running || (typeof navigator !== "undefined" && !navigator.onLine)) return;
    running = true;
    try { await syncOnce(db, profileId, deps); } catch { /* retried on the next tick */ } finally { running = false; }
  };
  const onVisible = () => { if (document.visibilityState === "visible") void tick(); };
  window.addEventListener("online", tick);
  document.addEventListener("visibilitychange", onVisible);
  const timer = setInterval(tick, 30_000);
  void tick();
  return () => {
    window.removeEventListener("online", tick);
    document.removeEventListener("visibilitychange", onVisible);
    clearInterval(timer);
  };
}
