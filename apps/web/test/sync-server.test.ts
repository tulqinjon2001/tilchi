import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { prisma } from "@tilchi/db";
import { replayCard } from "@tilchi/srs";
import { applyOps } from "@/server/sync/apply";
import { pullState } from "@/server/sync/pull";
import { makeWorld, id, iso, type World } from "./fixtures";

let w: World;
const now = new Date("2026-03-10T12:00:00Z");
const t = (minutes: number) => iso(now.getTime() + minutes * 60_000);

beforeAll(async () => { w = await makeWorld(); });
afterAll(async () => { await prisma.$disconnect(); });

const step = (stepIndex: number, over: object = {}) => ({
  id: id(), type: "step", createdAt: t(0), enrollmentId: w.enrollment.id, lessonId: w.lesson1.id, stepIndex, ...over,
});
const review = (cardId: string, rating: number, at: string, over: object = {}) => ({
  id: id(), type: "review", createdAt: at, cardId, rating, reviewedAt: at, ...over,
});

describe("idempotency", () => {
  it("applies an op once; a replay is 'duplicate'", async () => {
    const op = { id: id(), type: "attempt", createdAt: t(0), enrollmentId: w.enrollment.id, lessonId: w.lesson1.id,
      stepId: w.lesson1.steps[1]!.id, answer: { kind: "choice", selected: [1] } };
    expect((await applyOps(w.profile.id, [op], now))[0]!.status).toBe("applied");
    expect((await applyOps(w.profile.id, [op], now))[0]!.status).toBe("duplicate");
    expect(await prisma.attemptLog.count({ where: { id: op.id } })).toBe(1);
  });

  it("the same batch twice changes nothing the second time", async () => {
    const ops = [step(1), { id: id(), type: "daily", createdAt: t(0), learnerId: w.learner.id, day: "2026-03-10", xp: 10, cardsReviewed: 2, minutes: 3 }];
    await applyOps(w.profile.id, ops, now);
    const before = await prisma.dailyStat.findFirst({ where: { learnerId: w.learner.id } });
    const again = await applyOps(w.profile.id, ops, now);
    expect(again.map((r) => r.status)).toEqual(["duplicate", "duplicate"]);
    const after = await prisma.dailyStat.findFirst({ where: { learnerId: w.learner.id } });
    expect(after!.minutes).toBe(before!.minutes);
  });
});

describe("step position", () => {
  it("highest stepIndex wins regardless of arrival order", async () => {
    await applyOps(w.profile.id, [step(2)], now);
    await applyOps(w.profile.id, [step(1)], now); // late, older device
    const p = await prisma.lessonProgress.findUnique({ where: { id: w.progress1.id } });
    expect(p!.stepIndex).toBe(2);
  });

  it("rejects an index past the last step", async () => {
    expect((await applyOps(w.profile.id, [step(3)], now))[0]).toMatchObject({ status: "rejected", reason: "step_out_of_range" });
  });

  it("rejects ops on a locked lesson, and leaves no SyncOp behind", async () => {
    const op = step(0, { lessonId: w.lesson2.id });
    expect((await applyOps(w.profile.id, [op], now))[0]).toMatchObject({ status: "rejected", reason: "locked" });
    expect(await prisma.syncOp.count({ where: { id: op.id } })).toBe(0);
    const attempt = { id: id(), type: "attempt", createdAt: t(0), enrollmentId: w.enrollment.id, lessonId: w.lesson2.id,
      stepId: w.lesson2.steps[0]!.id, answer: { kind: "choice", selected: [1] } };
    expect((await applyOps(w.profile.id, [attempt], now))[0]!.reason).toBe("locked");
  });
});

describe("the client cannot unlock, complete or grade", () => {
  it("ignores smuggled server-only fields", async () => {
    const evil = { ...step(1), unlockedAt: t(0), completedAt: t(0), bestScore: 1 };
    await applyOps(w.profile.id, [evil], now);
    const l2 = await prisma.lessonProgress.findFirst({ where: { enrollmentId: w.enrollment.id, lessonId: w.lesson2.id } });
    const l1 = await prisma.lessonProgress.findUnique({ where: { id: w.progress1.id } });
    expect(l2!.unlockedAt).toBeNull();
    expect(l1!.completedAt).toBeNull();
    expect(l1!.bestScore).toBeNull();
  });

  it("the server grades attempts; a client-sent isCorrect is ignored", async () => {
    const base = { type: "attempt", createdAt: t(0), enrollmentId: w.enrollment.id, lessonId: w.lesson1.id, stepId: w.lesson1.steps[2]!.id };
    const right = { id: id(), ...base, itemIndex: 0, answer: { kind: "choice", selected: [1] } };
    const wrong = { id: id(), ...base, itemIndex: 1, answer: { kind: "fill", text: "mars" }, isCorrect: true };
    const bad = { id: id(), ...base, itemIndex: 9, answer: { kind: "fill", text: "x" } };
    const res = await applyOps(w.profile.id, [right, wrong, bad], now);
    expect(res.map((r) => r.status)).toEqual(["applied", "applied", "rejected"]);
    expect(res[2]!.reason).toBe("item_not_found");
    expect((await prisma.attemptLog.findUnique({ where: { id: right.id } }))!.isCorrect).toBe(true);
    expect((await prisma.attemptLog.findUnique({ where: { id: wrong.id } }))!.isCorrect).toBe(false);
  });

  it("does not grade non-gradable steps", async () => {
    const op = { id: id(), type: "attempt", createdAt: t(0), enrollmentId: w.enrollment.id, lessonId: w.lesson1.id,
      stepId: w.lesson1.steps[0]!.id, answer: { kind: "fill", text: "x" } };
    expect((await applyOps(w.profile.id, [op], now))[0]!.reason).toBe("not_gradable");
  });
});

describe("profile isolation", () => {
  it("cannot touch another profile's enrollment, card or learner", async () => {
    const ops = [
      step(1, { enrollmentId: w.otherEnrollment.id }),
      review(w.otherCard.id, 3, t(0)),
      { id: id(), type: "daily", createdAt: t(0), learnerId: w.otherLearner.id, day: "2026-03-10", xp: 5 },
    ];
    const res = await applyOps(w.profile.id, ops, now);
    expect(res.map((r) => r.reason)).toEqual(["enrollment_not_found", "card_not_found", "learner_not_found"]);
  });
});

describe("reviews", () => {
  it("card state is the replay of the log, whatever order ops arrive in", async () => {
    const a = review(w.card.id, 3, t(0)), b = review(w.card.id, 3, t(60 * 24 * 2)), c = review(w.card.id, 1, t(60 * 24 * 6));
    const later = new Date(now.getTime() + 10 * 864e5);
    await applyOps(w.profile.id, [c, a], later); // newest first, e.g. a second device syncing late
    await applyOps(w.profile.id, [b], later);
    const row = await prisma.userCard.findUnique({ where: { id: w.card.id } });
    const expected = replayCard(
      [a, b, c].map((r) => ({ rating: r.rating as 1 | 2 | 3 | 4, reviewedAt: new Date(r.reviewedAt) })),
      new Date(a.reviewedAt),
    );
    expect(row).toMatchObject({ reps: 3, lapses: 1, state: expected.state, stability: expected.stability, difficulty: expected.difficulty });
    expect(row!.due.getTime()).toBe(expected.due.getTime());
  });

  it("rejects far-future reviews and bad ratings", async () => {
    const future = review(w.card2.id, 3, t(60 * 24));
    const badRating = review(w.card2.id, 7, t(0));
    const res = await applyOps(w.profile.id, [future, badRating], now);
    expect(res.map((r) => r.reason)).toEqual(["future", "invalid"]);
    expect(await prisma.reviewLog.count({ where: { cardId: w.card2.id } })).toBe(0);
  });

  it("concurrent syncs of the same card lose no review", async () => {
    const ops = Array.from({ length: 6 }, (_, i) => review(w.card2.id, 3, t(-60 * 24 * (6 - i))));
    await Promise.all(ops.map((op) => applyOps(w.profile.id, [op], now)));
    expect(await prisma.reviewLog.count({ where: { cardId: w.card2.id } })).toBe(6);
    expect((await prisma.userCard.findUnique({ where: { id: w.card2.id } }))!.reps).toBe(6);
  });
});

describe("daily stats", () => {
  it("adds minutes once, ignores client XP, and rejects made-up days", async () => {
    const mk = (over: object = {}) => ({ id: id(), type: "daily", createdAt: t(0), learnerId: w.learner.id, day: "2026-03-11", xp: 10, cardsReviewed: 1, minutes: 2, ...over });
    const a = mk(), b = mk();
    await applyOps(w.profile.id, [a, b, a], now);
    const row = await prisma.dailyStat.findFirst({ where: { learnerId: w.learner.id, day: new Date("2026-03-11T00:00:00Z") } });
    expect(row).toMatchObject({ xp: 0, cardsReviewed: 0, minutes: 4 });
    expect((await applyOps(w.profile.id, [mk({ day: "2020-01-01" })], now))[0]!.reason).toBe("bad_day");
    expect((await applyOps(w.profile.id, [mk({ minutes: 99999 })], now))[0]!.reason).toBe("invalid");
  });
});

describe("pull", () => {
  it("returns only changes since the cursor", async () => {
    const first = await pullState(w.profile.id, null);
    expect(first.lessonProgress.length).toBe(2);
    expect(first.cards.length).toBe(2);
    expect(first.enrollments.map((e) => e.id)).toEqual([w.enrollment.id]);

    await new Promise((r) => setTimeout(r, 20));
    await prisma.lessonProgress.update({ where: { id: w.progress1.id }, data: { bestScore: 0.8 } });
    const next = await pullState(w.profile.id, new Date(first.cursor));
    expect(next.lessonProgress.map((p) => p.id)).toEqual([w.progress1.id]);
    expect(next.cards).toEqual([]);
  });

  it("never includes another profile's data", async () => {
    const p = await pullState(w.profile.id, null);
    expect(p.cards.some((c) => c.id === w.otherCard.id)).toBe(false);
    expect(p.learners.some((l) => l.id === w.otherLearner.id)).toBe(false);
  });
});

describe("validation", () => {
  it("one malformed op does not block the batch", async () => {
    const res = await applyOps(w.profile.id, [{ nonsense: true }, step(1)], now);
    expect(res[0]).toMatchObject({ status: "rejected", reason: "invalid" });
    expect(["applied", "duplicate"]).toContain(res[1]!.status);
  });
});
