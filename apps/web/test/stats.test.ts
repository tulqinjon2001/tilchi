import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@tilchi/db";
import { dayDate } from "@/lib/day";
import { getStats } from "@/server/analytics/stats";
import { id, makeWorld } from "./fixtures";

afterAll(async () => { await prisma.$disconnect(); });

// Other test files share the database, so everything period-based is checked in a year of its own.
const NOW = new Date("2031-03-10T10:00:00Z");
const at = (day: string) => new Date(`${day}T06:00:00Z`);

async function seed() {
  const w = await makeWorld();
  await prisma.profile.update({ where: { id: w.profile.id }, data: { createdAt: at("2031-03-09") } });
  // The same person in a second language on the same day is still one learner.
  const code = `s-${Date.now()}`.slice(0, 20);
  await prisma.language.create({ data: { code, name: "S" } });
  const second = await prisma.languageLearner.create({ data: { profileId: w.profile.id, languageCode: code } });
  await prisma.dailyStat.createMany({
    data: [
      { learnerId: w.learner.id, day: dayDate("2031-03-10"), minutes: 5, cardsReviewed: 3 },
      { learnerId: second.id, day: dayDate("2031-03-10"), minutes: 2, cardsReviewed: 1 },
      { learnerId: w.otherLearner.id, day: dayDate("2031-03-06"), minutes: 1 },
      { learnerId: w.learner.id, day: dayDate("2031-03-01"), minutes: 9 }, // outside a week
    ],
  });
  await prisma.lessonProgress.update({
    where: { id: w.progress1.id },
    data: { stepIndex: 2, bestScore: 1, completedAt: at("2031-03-10") },
  });
  const attempt = (isCorrect: boolean | null, createdAt: Date) => ({
    id: id(), enrollmentId: w.enrollment.id, lessonId: w.lesson1.id, stepId: w.lesson1.steps[1]!.id, answer: {}, mistakeTags: [], isCorrect, createdAt,
  });
  await prisma.attemptLog.createMany({
    data: [attempt(true, at("2031-03-10")), attempt(false, at("2031-03-05")), attempt(null, at("2031-03-10")), attempt(true, at("2031-02-01"))],
  });
  await prisma.aiUsage.createMany({
    data: [
      { userId: w.user.id, day: "2031-03-10", kind: "practice", count: 20 },
      { userId: w.user.id, day: "2031-03-08", kind: "message", count: 4 },
      { userId: w.user.id, day: "2031-03-10", kind: "voice", count: 0 }, // refunded
    ],
  });
  return w;
}

describe("admin statistics", () => {
  it("counts learners, lessons, answers and AI use for the period, and leaves staff out", async () => {
    const w = await seed();
    const s = await getStats(7, NOW);
    expect(s).toMatchObject({ activeToday: 1, activeInPeriod: 2, newProfiles: 1, completedInPeriod: 1, answers: { total: 2, correct: 1 }, aiAccounts: 1 });
    expect(s.daily.map((d) => d.day)).toEqual(["2031-03-04", "2031-03-05", "2031-03-06", "2031-03-07", "2031-03-08", "2031-03-09", "2031-03-10"]);
    expect(s.daily.at(-1)).toEqual({ day: "2031-03-10", active: 1, minutes: 7, cards: 4 });
    expect(s.lessons.find((l) => l.id === w.lesson1.id)).toMatchObject({ opened: 2, started: 1, completed: 1, avgScore: 1 });
    expect(s.lessons.some((l) => l.id === w.lesson2.id)).toBe(false); // locked for everyone
    expect(s.ai).toEqual([
      { kind: "message", inPeriod: 4, today: 0, atLimitToday: 0 },
      { kind: "practice", inPeriod: 20, today: 20, atLimitToday: 1 },
      { kind: "voice", inPeriod: 0, today: 0, atLimitToday: 0 },
      { kind: "tagging", inPeriod: 0, today: 0, atLimitToday: 0 },
    ]);

    await prisma.user.update({ where: { id: w.user.id }, data: { role: "ADMIN" } });
    const without = await getStats(7, NOW);
    expect(without).toMatchObject({ activeToday: 0, activeInPeriod: 1, newProfiles: 0, completedInPeriod: 0, answers: { total: 0, correct: 0 }, aiAccounts: 0 });
    expect(without.lessons.find((l) => l.id === w.lesson1.id)).toMatchObject({ opened: 1, completed: 0, avgScore: null });
  });
});
