import "fake-indexeddb/auto";
import { describe, expect, it, beforeEach, afterAll } from "vitest";
import { prisma } from "@tilchi/db";
import { TilchiDb } from "@/lib/offline/db";
import { recordAttempt, recordDaily, recordReview, recordStep } from "@/lib/offline/mutations";
import { applyPull, syncOnce, AuthError, NetworkError } from "@/lib/offline/sync";
import { runSync } from "@/server/sync";
import { dayOf } from "@/lib/day";
import { makeWorld, type World } from "./fixtures";

let w: World;
let db: TilchiDb;
let dbN = 0;

/** A fetch that talks straight to the real server logic (no HTTP), with failure injection. */
function serverFetch(profileId: string, opts: { failBefore?: boolean; dropResponse?: boolean; status?: number } = {}) {
  const calls: unknown[] = [];
  const f = (async (_url: unknown, init: { body: string }) => {
    const body = JSON.parse(init.body);
    calls.push(body);
    if (opts.status) return new Response("{}", { status: opts.status });
    if (opts.failBefore) throw new TypeError("offline");
    const data = await runSync(profileId, body);
    if (opts.dropResponse) throw new TypeError("connection reset after server applied");
    return new Response(JSON.stringify(data), { status: 200 });
  }) as unknown as typeof fetch;
  return { f, calls };
}

beforeEach(async () => {
  w = await makeWorld();
  db = new TilchiDb(`${w.profile.id}-${++dbN}`);
  // Start from a synced state, as after the first pull.
  const first = serverFetch(w.profile.id);
  await syncOnce(db, w.profile.id, { fetch: first.f });
});
afterAll(async () => { await prisma.$disconnect(); });

describe("offline queueing", () => {
  it("mutations update the mirror and queue ops in one go", async () => {
    expect(await recordStep(db, w.enrollment.id, w.lesson1.id, 2)).toBe(true);
    await recordReview(db, w.card.id, 3);
    await recordDaily(db, w.learner.id, 5);
    expect((await db.outbox.toArray()).map((o) => o.type).sort()).toEqual(["daily", "review", "step"]);
    expect((await db.lessonProgress.where("[enrollmentId+lessonId]").equals([w.enrollment.id, w.lesson1.id]).first())!.stepIndex).toBe(2);
    expect((await db.cards.get(w.card.id))!.reps).toBe(1);
  });

  it("refuses to queue steps for a lesson that is locked locally", async () => {
    expect(await recordStep(db, w.enrollment.id, w.lesson2.id, 0)).toBe(false);
    expect(await db.outbox.count()).toBe(0);
  });

  it("does not queue a step that does not advance", async () => {
    await recordStep(db, w.enrollment.id, w.lesson1.id, 2);
    await recordStep(db, w.enrollment.id, w.lesson1.id, 1);
    expect(await db.outbox.count()).toBe(1);
  });
});

describe("syncOnce", () => {
  it("offline: ops stay queued and tries are counted; later they go through", async () => {
    await recordStep(db, w.enrollment.id, w.lesson1.id, 2);
    await expect(syncOnce(db, w.profile.id, { fetch: serverFetch(w.profile.id, { failBefore: true }).f })).rejects.toBeInstanceOf(NetworkError);
    const [row] = await db.outbox.toArray();
    expect(row).toMatchObject({ status: "pending", tries: 1 });

    await syncOnce(db, w.profile.id, { fetch: serverFetch(w.profile.id).f });
    expect(await db.outbox.count()).toBe(0);
    expect((await prisma.lessonProgress.findUnique({ where: { id: w.progress1.id } }))!.stepIndex).toBe(2);
  });

  it("a lost response is safe: the resend is 'duplicate' and nothing double-counts", async () => {
    await recordDaily(db, w.learner.id, 4);
    await recordReview(db, w.card.id, 3);
    await expect(syncOnce(db, w.profile.id, { fetch: serverFetch(w.profile.id, { dropResponse: true }).f })).rejects.toBeInstanceOf(NetworkError);
    expect(await db.outbox.count()).toBe(2); // client doesn't know the server applied them

    await syncOnce(db, w.profile.id, { fetch: serverFetch(w.profile.id).f });
    expect(await db.outbox.count()).toBe(0);
    const stat = await prisma.dailyStat.findFirst({ where: { learnerId: w.learner.id } });
    expect(stat).toMatchObject({ xp: 1, cardsReviewed: 1, minutes: 4 });
    expect(await prisma.reviewLog.count({ where: { cardId: w.card.id } })).toBe(1);
  });

  it("rejected ops are parked, not retried forever", async () => {
    await recordAttempt(db, { enrollmentId: w.enrollment.id, lessonId: w.lesson1.id, stepId: w.lesson1.steps[0]!.id, answer: { kind: "fill", text: "x" } });
    const { f, calls } = serverFetch(w.profile.id);
    await syncOnce(db, w.profile.id, { fetch: f });
    expect(await db.outbox.toArray()).toMatchObject([{ status: "rejected", reason: "not_gradable" }]);
    await syncOnce(db, w.profile.id, { fetch: f });
    expect((calls.at(-1) as { ops: unknown[] }).ops).toEqual([]); // not resent
  });

  it("401/403 surface as AuthError and keep the queue intact", async () => {
    await recordStep(db, w.enrollment.id, w.lesson1.id, 1);
    await expect(syncOnce(db, w.profile.id, { fetch: serverFetch(w.profile.id, { status: 401 }).f })).rejects.toBeInstanceOf(AuthError);
    expect(await db.outbox.count()).toBe(1);
  });

  it("sends oldest ops first, in batches of at most 100", async () => {
    const t0 = Date.now() - 200_000; // real recent times: the server rejects made-up days
    for (let i = 0; i < 120; i++) await recordDaily(db, w.learner.id, 1, new Date(t0 + i * 1000));
    const { f, calls } = serverFetch(w.profile.id);
    await syncOnce(db, w.profile.id, { fetch: f });
    expect(calls.map((c) => (c as { ops: unknown[] }).ops.length)).toEqual([100, 20]);
    expect(await db.outbox.count()).toBe(0);
    expect((await prisma.dailyStat.findFirst({ where: { learnerId: w.learner.id } }))!.minutes).toBe(120);
  });
});

describe("applyPull merge rules", () => {
  it("stepIndex = max(local, server): an old server snapshot cannot move progress back", async () => {
    await recordStep(db, w.enrollment.id, w.lesson1.id, 2);
    const snap = await runSync(w.profile.id, { ops: [] }); // server still has stepIndex 0
    await applyPull(db, snap.pull);
    expect((await db.lessonProgress.where("[enrollmentId+lessonId]").equals([w.enrollment.id, w.lesson1.id]).first())!.stepIndex).toBe(2);
  });

  it("server-owned unlock state always comes from the server", async () => {
    await prisma.lessonProgress.updateMany({ where: { enrollmentId: w.enrollment.id, lessonId: w.lesson2.id }, data: { unlockedAt: new Date() } });
    await syncOnce(db, w.profile.id, { fetch: serverFetch(w.profile.id).f });
    expect((await db.lessonProgress.where("[enrollmentId+lessonId]").equals([w.enrollment.id, w.lesson2.id]).first())!.unlockedAt).not.toBeNull();
    expect(await recordStep(db, w.enrollment.id, w.lesson2.id, 0)).toBe(true);
  });

  it("a card with a pending review is not overwritten by an older server copy", async () => {
    await recordReview(db, w.card.id, 4);
    const local = (await db.cards.get(w.card.id))!;
    await applyPull(db, (await runSync(w.profile.id, { ops: [] })).pull); // server hasn't seen the review yet
    expect(await db.cards.get(w.card.id)).toEqual(local);
    expect(local.reps).toBe(1);
  });

  it("after sync, the local card equals the server card", async () => {
    await recordReview(db, w.card.id, 3);
    await syncOnce(db, w.profile.id, { fetch: serverFetch(w.profile.id).f });
    await syncOnce(db, w.profile.id, { fetch: serverFetch(w.profile.id).f }); // second pull picks up the recomputed card
    const server = await prisma.userCard.findUnique({ where: { id: w.card.id } });
    const local = (await db.cards.get(w.card.id))!;
    expect(local).toMatchObject({ reps: server!.reps, state: server!.state });
    expect(new Date(local.due).getTime()).toBe(server!.due.getTime());
  });

  it("daily stats: server total plus unsent deltas, so numbers never dip offline", async () => {
    const day = dayOf(new Date());
    await recordReview(db, w.card.id, 3);
    await recordDaily(db, w.learner.id, 2);
    await syncOnce(db, w.profile.id, { fetch: serverFetch(w.profile.id).f });
    await recordReview(db, w.card2.id, 3); // offline, unsent
    await recordReview(db, w.card2.id, 3); // same card, same day: no second XP
    await recordDaily(db, w.learner.id, 5);
    const expected = { xp: 2, cardsReviewed: 3, minutes: 7 };
    expect(await db.dailyStats.get([w.learner.id, day])).toMatchObject(expected);
    await applyPull(db, (await runSync(w.profile.id, { ops: [] })).pull);
    expect(await db.dailyStats.get([w.learner.id, day])).toMatchObject(expected);
    await syncOnce(db, w.profile.id, { fetch: serverFetch(w.profile.id).f });
    expect(await db.dailyStats.get([w.learner.id, day])).toMatchObject(expected);
  });

  it("stores the server's grade and quiz result on the device", async () => {
    const base = { enrollmentId: w.enrollment.id, lessonId: w.lesson1.id };
    await recordAttempt(db, { ...base, stepId: w.lesson1.steps[1]!.id, answer: { kind: "choice", selected: [0] } });
    const runId = crypto.randomUUID();
    const quiz = { ...base, stepId: w.lesson1.steps[2]!.id, runId };
    await recordAttempt(db, { ...quiz, itemIndex: 0, answer: { kind: "choice", selected: [1] } });
    await recordAttempt(db, { ...quiz, itemIndex: 1, answer: { kind: "fill", text: "world" } });
    await syncOnce(db, w.profile.id, { fetch: serverFetch(w.profile.id).f });
    const rows = await db.attempts.toArray();
    expect(rows.find((r) => !r.runId)!.isCorrect).toBe(false);
    expect(rows.filter((r) => r.runId).map((r) => r.isCorrect)).toEqual([undefined, undefined]);
    expect((await db.meta.get(`quiz:${runId}`))!.value).toMatchObject({ score: 1, passed: true });
    // The unlock arrives with the same sync.
    expect((await db.lessonProgress.where("[enrollmentId+lessonId]").equals([w.enrollment.id, w.lesson2.id]).first())!.unlockedAt).not.toBeNull();
  });
});

describe("two devices of one profile", () => {
  it("converge to the same progress", async () => {
    const dbB = new TilchiDb(`${w.profile.id}-b-${++dbN}`);
    await syncOnce(dbB, w.profile.id, { fetch: serverFetch(w.profile.id).f });
    await recordStep(db, w.enrollment.id, w.lesson1.id, 2);
    await recordStep(dbB, w.enrollment.id, w.lesson1.id, 1);
    await recordDaily(db, w.learner.id, 3);
    await recordDaily(dbB, w.learner.id, 4);
    for (const d of [dbB, db, dbB, db]) await syncOnce(d, w.profile.id, { fetch: serverFetch(w.profile.id).f });
    const day = dayOf(new Date());
    for (const d of [db, dbB]) {
      expect((await d.lessonProgress.where("[enrollmentId+lessonId]").equals([w.enrollment.id, w.lesson1.id]).first())!.stepIndex).toBe(2);
      expect((await d.dailyStats.get([w.learner.id, day]))!.minutes).toBe(7);
    }
  });
});
