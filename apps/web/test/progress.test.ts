import "fake-indexeddb/auto";
import { describe, expect, it, afterAll } from "vitest";
import { prisma } from "@tilchi/db";
import { TilchiDb } from "@/lib/offline/db";
import { applyPull } from "@/lib/offline/sync";
import { saveSettings } from "@/server/profile/settings";
import { pullState } from "@/server/sync/pull";
import { makeWorld } from "./fixtures";

afterAll(async () => { await prisma.$disconnect(); });

describe("home and progress data", () => {
  it("the pull carries book titles, lesson counts and this profile's achievements only", async () => {
    const w = await makeWorld();
    await prisma.achievement.upsert({ where: { code: "t_lesson" }, update: {}, create: { code: "t_lesson", title: "T", description: "d", rule: { type: "lessons", value: 1 } } });
    await prisma.userAchievement.createMany({ data: [{ learnerId: w.learner.id, code: "t_lesson" }, { learnerId: w.otherLearner.id, code: "t_lesson" }] });

    const pull = await pullState(w.profile.id, null);
    expect(pull.enrollments[0]).toMatchObject({ book: { title: "B" }, lessons: 2 });
    expect(pull.achievements.catalog.map((a) => a.code)).toContain("t_lesson");
    expect(pull.achievements.unlocked.map((u) => u.learnerId)).toEqual([w.learner.id]);

    const db = new TilchiDb(`${w.profile.id}-progress`);
    await applyPull(db, pull);
    expect((await db.meta.get("achievements"))!.value).toEqual(pull.achievements);
  });
});

describe("saving settings", () => {
  it("stores valid choices, keeps other keys, rejects anything else", async () => {
    const w = await makeWorld();
    await prisma.profile.update({ where: { id: w.profile.id }, data: { settings: { theme: "dark" } } });
    expect((await saveSettings(w.profile.id, { dailyGoalMinutes: 20, newWordsPerDay: 5, autoPronounce: false })).ok).toBe(true);
    expect((await saveSettings(w.profile.id, { dailyGoalMinutes: 999, newWordsPerDay: 5, autoPronounce: false })).ok).toBe(false);
    expect((await prisma.profile.findUnique({ where: { id: w.profile.id } }))!.settings)
      .toEqual({ theme: "dark", dailyGoalMinutes: 20, newWordsPerDay: 5, autoPronounce: false });
  });
});
