import { describe, expect, it } from "vitest";
import { readSettings } from "./settings";
import { dayLabel, lastDays } from "./stats";

describe("activity days", () => {
  it("fills quiet days with zeros and ignores other learners", () => {
    const rows = [
      { learnerId: "a", day: "2026-02-28", minutes: 5, xp: 1, cardsReviewed: 1 },
      { learnerId: "b", day: "2026-03-01", minutes: 99, xp: 99, cardsReviewed: 99 },
    ];
    const days = lastDays(rows, "a", "2026-03-01", 3);
    expect(days.map((d) => [d.day, d.minutes])).toEqual([["2026-02-27", 0], ["2026-02-28", 5], ["2026-03-01", 0]]);
    expect(dayLabel("2026-03-09")).toBe("09.03");
  });
});

describe("settings", () => {
  it("keeps valid values and replaces bad or missing ones with defaults", () => {
    expect(readSettings(null)).toEqual({ dailyGoalMinutes: 10, newWordsPerDay: 10, autoPronounce: true });
    expect(readSettings({ dailyGoalMinutes: 30, newWordsPerDay: 0, autoPronounce: false })).toEqual({ dailyGoalMinutes: 30, newWordsPerDay: 0, autoPronounce: false });
    expect(readSettings({ dailyGoalMinutes: 7, newWordsPerDay: null, autoPronounce: "no" })).toEqual({ dailyGoalMinutes: 10, newWordsPerDay: 10, autoPronounce: true });
  });
});
