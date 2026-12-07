import { describe, expect, it, beforeAll, afterAll, beforeEach } from "vitest";
import { prisma } from "@tilchi/db";
import { applyOps } from "@/server/sync/apply";
import { pullState } from "@/server/sync/pull";
import { currentStreak, streakFrom } from "@/server/learning/streak";
import { dayBounds, dayOf } from "@/lib/day";
import { makeWorld, id, iso, type World } from "./fixtures";

let w: World;
const now = new Date("2026-03-10T12:00:00Z");

beforeAll(async () => {
  for (const [code, rule] of [["t_lesson", { type: "lessons", value: 1 }], ["t_book", { type: "books", value: 1 }],
    ["t_perfect", { type: "quiz_score", value: 1 }], ["t_reviews", { type: "reviews", value: 2 }]] as const) {
    await prisma.achievement.upsert({ where: { code }, update: {}, create: { code, title: code, description: code, rule } });
  }
});
beforeEach(async () => { w = await makeWorld(); });
afterAll(async () => { await prisma.$disconnect(); });

const right = [{ kind: "choice", selected: [1] }, { kind: "fill", text: "World" }];
const wrong = [{ kind: "choice", selected: [0] }, { kind: "fill", text: "world" }];

const answer = (runId: string, itemIndex: number, a: object, at = now) => ({
  id: id(), type: "attempt", createdAt: iso(at), enrollmentId: w.enrollment.id, lessonId: w.lesson1.id,
  stepId: w.lesson1.steps[2]!.id, runId, itemIndex, answer: a,
});
const run = (answers: object[], runId = id(), at = now) => answers.map((a, i) => answer(runId, i, a, at));

const progress = (lessonId: string) =>
  prisma.lessonProgress.findUnique({ where: { enrollmentId_lessonId: { enrollmentId: w.enrollment.id, lessonId } } });
const learner = () => prisma.languageLearner.findUniqueOrThrow({ where: { id: w.learner.id }, include: { achievements: true } });
const codes = async () => (await learner()).achievements.map((a) => a.code).filter((c) => c.startsWith("t_")).sort();

describe("quiz grading and unlocking", () => {
  it("an unfinished run reveals nothing and changes nothing", async () => {
    const [first] = run(right);
    const [res] = await applyOps(w.profile.id, [first!], now);
    expect(res).toEqual({ id: first!.id, status: "applied" });
    expect((await progress(w.lesson1.id))!.bestScore).toBeNull();
  });

  it("a failed run records the score but unlocks nothing", async () => {
    const res = await applyOps(w.profile.id, run(wrong), now);
    expect(res[1]!.quiz).toMatchObject({ score: 0.5, passed: false, correct: [false, true] });
    expect(await progress(w.lesson1.id)).toMatchObject({ bestScore: 0.5, completedAt: null });
    expect((await progress(w.lesson2.id))!.unlockedAt).toBeNull();
    expect((await learner()).xpTotal).toBe(0);
  });

  it("a passed run completes the lesson, unlocks the next one and pays XP once", async () => {
    const ops = run(right);
    const res = await applyOps(w.profile.id, ops, now);
    expect(res[1]!.quiz).toMatchObject({ score: 1, passed: true });
    expect(await progress(w.lesson1.id)).toMatchObject({ bestScore: 1, completedAt: now });
    expect((await progress(w.lesson2.id))!.unlockedAt).toEqual(now);
    expect(await learner()).toMatchObject({ xpTotal: 20, streakDays: 1 });
    expect(await codes()).toEqual(["t_lesson", "t_perfect"]);

    // Resend of the same ops: same feedback, nothing counted twice. A second pass pays nothing.
    const again = await applyOps(w.profile.id, ops, now);
    expect(again[1]).toMatchObject({ status: "duplicate", quiz: { score: 1, passed: true } });
    await applyOps(w.profile.id, run(right), now);
    await applyOps(w.profile.id, run(wrong), now); // a later bad run takes nothing back
    expect((await learner()).xpTotal).toBe(20);
    expect(await progress(w.lesson1.id)).toMatchObject({ bestScore: 1, completedAt: now });
  });

  it("answers of a run are final, and runs cannot be mixed", async () => {
    const runId = id();
    await applyOps(w.profile.id, run(wrong, runId), now);
    const [res] = await applyOps(w.profile.id, [answer(runId, 0, right[0]!)], now);
    expect(res).toMatchObject({ status: "rejected", reason: "already_answered" });
    // Half of one run plus half of another is not a finished run.
    await applyOps(w.profile.id, [answer(id(), 0, right[0]!), answer(id(), 1, right[1]!)], now);
    expect((await progress(w.lesson1.id))!.completedAt).toBeNull();
  });

  it("the last two answers arriving at once still complete the lesson", async () => {
    const [a, b] = run(right);
    await Promise.all([applyOps(w.profile.id, [a!], now), applyOps(w.profile.id, [b!], now)]);
    expect((await progress(w.lesson1.id))!.completedAt).not.toBeNull();
  });

  it("finishing the last lesson completes the book", async () => {
    await prisma.lesson.update({ where: { id: w.lesson2.id }, data: { status: "DRAFT" } });
    await applyOps(w.profile.id, run(right), now);
    expect((await prisma.bookEnrollment.findUnique({ where: { id: w.enrollment.id } }))!.completedAt).toEqual(now);
    expect(await codes()).toContain("t_book");
  });
});

describe("review XP", () => {
  const review = (cardId: string, at: Date) => ({ id: id(), type: "review", createdAt: iso(at), cardId, rating: 3, reviewedAt: iso(at) });

  it("pays 1 XP per card per Tashkent day", async () => {
    const lateEvening = new Date("2026-03-09T18:30:00Z"); // 23:30 in Tashkent
    const afterMidnight = new Date("2026-03-09T19:30:00Z"); // 00:30 the next day
    await applyOps(w.profile.id, [review(w.card.id, lateEvening), review(w.card.id, lateEvening), review(w.card.id, afterMidnight), review(w.card2.id, afterMidnight)], now);
    const stats = await prisma.dailyStat.findMany({ where: { learnerId: w.learner.id }, orderBy: { day: "asc" } });
    expect(stats.map((s) => [s.day.toISOString().slice(0, 10), s.xp, s.cardsReviewed])).toEqual([["2026-03-09", 1, 2], ["2026-03-10", 2, 2]]);
    expect(await learner()).toMatchObject({ xpTotal: 3, streakDays: 2 });
    expect(await codes()).toContain("t_reviews");
  });

  it("pull shows 0 once the streak has lapsed", async () => {
    await applyOps(w.profile.id, [review(w.card.id, now)], now);
    expect((await pullState(w.profile.id, null, now)).learners[0]!.streakDays).toBe(1);
    expect((await pullState(w.profile.id, null, new Date(now.getTime() + 3 * 864e5))).learners[0]!.streakDays).toBe(0);
  });
});

describe("streak rules", () => {
  const days = (...n: number[]) => n.map((d) => `2026-01-${String(d).padStart(2, "0")}`);

  it("counts consecutive days and restarts after a gap", () => {
    expect(streakFrom(days(3, 1, 2))).toMatchObject({ streak: 3, best: 3, freeze: 0, last: "2026-01-03" });
    expect(streakFrom(days(1, 2, 3, 5))).toMatchObject({ streak: 1, best: 3 });
  });

  it("earns a freeze every 7 days (max 2) and spends it on missed days", () => {
    expect(streakFrom(days(1, 2, 3, 4, 5, 6, 7))).toMatchObject({ streak: 7, freeze: 1 });
    expect(streakFrom(days(1, 2, 3, 4, 5, 6, 7, 9))).toMatchObject({ streak: 8, freeze: 0 });
    expect(streakFrom(days(...Array.from({ length: 21 }, (_, i) => i + 1))).freeze).toBe(2);
  });

  it("current streak covers today and yesterday, and freezes cover the rest", () => {
    const s = { streak: 7, freeze: 1, last: "2026-01-07" };
    expect(currentStreak(s, "2026-01-08")).toEqual({ streak: 7, freeze: 1 });
    expect(currentStreak(s, "2026-01-09")).toEqual({ streak: 7, freeze: 0 });
    expect(currentStreak(s, "2026-01-10")).toEqual({ streak: 0, freeze: 0 });
  });

  it("day boundaries follow Tashkent time", () => {
    expect(dayOf(new Date("2026-01-01T19:00:00Z"))).toBe("2026-01-02");
    expect(dayBounds("2026-01-02").from.toISOString()).toBe("2026-01-01T19:00:00.000Z");
  });
});

describe("lesson words become review cards", () => {
  async function withVocab() {
    const language = (await prisma.languageLearner.findUniqueOrThrow({ where: { id: w.learner.id } })).languageCode;
    for (const lemma of ["cat", "dog"]) {
      const word = await prisma.word.create({ data: { languageCode: language, lemma, translation: `${lemma}-uz`, pos: "noun" } });
      await prisma.lessonWord.create({ data: { lessonId: w.lesson1.id, wordId: word.id } });
    }
    // material(0), vocab(1), quiz(2)
    await prisma.lessonStep.update({ where: { id: w.lesson1.steps[1]!.id }, data: { type: "vocab", payload: { wordIds: ["x"] } } });
  }
  const stepOp = (stepIndex: number) => ({ id: id(), type: "step", createdAt: iso(now), enrollmentId: w.enrollment.id, lessonId: w.lesson1.id, stepIndex });
  const cards = () => prisma.userCard.findMany({ where: { learnerId: w.learner.id, source: "lesson" }, include: { word: true } });

  it("on reaching the vocabulary step, once", async () => {
    await withVocab();
    await applyOps(w.profile.id, [stepOp(1)], now);
    await Promise.all([applyOps(w.profile.id, [stepOp(2)], now), applyOps(w.profile.id, [stepOp(2)], now)]);
    const made = await cards();
    expect(made.map((c) => c.word!.lemma).sort()).toEqual(["cat", "dog"]);
    expect(made[0]).toMatchObject({ state: 0, due: now });
    // The device gets the word with the card, so review needs no downloaded book.
    const pulled = (await pullState(w.profile.id, null, now)).cards.find((c) => c.wordId === made[0]!.wordId)!;
    expect(pulled.word).toMatchObject({ lemma: made[0]!.word!.lemma, translation: made[0]!.word!.translation });
  });

  it("not before it", async () => {
    await withVocab();
    await applyOps(w.profile.id, [stepOp(0)], now);
    expect(await cards()).toEqual([]);
  });

  it("on completing the lesson, even if the step was never reported", async () => {
    await withVocab();
    await applyOps(w.profile.id, run(right), now);
    expect(await cards()).toHaveLength(2);
  });
});
