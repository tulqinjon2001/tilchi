import { describe, expect, it } from "vitest";
import type { CardRow } from "@/lib/offline/db";
import { buildQueue, previewIntervals, shortDuration } from "./queue";

const now = new Date("2026-05-01T10:00:00Z");
const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000).toISOString();
const card = (id: string, state: number, dueIn: number): CardRow => ({
  id, learnerId: "l", wordId: id, customFront: null, customBack: null, source: "lesson",
  state, stability: 0, difficulty: 0, due: at(dueIn), reps: 0, lapses: 0, lastReview: null, updatedAt: at(0),
});

describe("review queue", () => {
  const cards = [card("new", 0, -1), card("new2", 0, -1), card("rev", 2, -60), card("learn", 1, -5), card("notYet", 2, 60 * 24)];

  it("takes due learning cards, then due reviews, then new ones up to the daily limit", () => {
    expect(buildQueue(cards, now, 1)).toMatchObject({ next: { id: "learn" }, due: 2, fresh: 1 });
    const rest = cards.filter((c) => c.id !== "learn");
    expect(buildQueue(rest, now, 1).next!.id).toBe("rev");
    expect(buildQueue(rest.filter((c) => c.id !== "rev"), now, 1).next!.id).toBe("new");
  });

  it("stops offering new cards once today's limit is used", () => {
    const only = [card("new", 0, -1), card("notYet", 2, 60 * 24)];
    expect(buildQueue(only, now, 0)).toMatchObject({ next: null, fresh: 0, later: at(60 * 24) });
  });

  it("shows a learning card slightly early instead of ending the session", () => {
    expect(buildQueue([card("soon", 1, 10)], now, 5).next!.id).toBe("soon");
    expect(buildQueue([card("far", 1, 45)], now, 5)).toMatchObject({ next: null, later: at(45) });
  });

  it("predicts longer waits for easier answers", () => {
    const p = previewIntervals(card("n", 0, 0), now);
    expect(p[1]).toBeLessThan(p[3]);
    expect(p[3]).toBeLessThan(p[4]);
  });

  it("formats durations", () => {
    expect([shortDuration(30_000), shortDuration(10 * 60_000), shortDuration(3 * 3600_000), shortDuration(5 * 864e5), shortDuration(65 * 864e5), shortDuration(400 * 864e5)])
      .toEqual(["1 daq", "10 daq", "3 soat", "5 kun", "2 oy", "1 yil"]);
  });
});
