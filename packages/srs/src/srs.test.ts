import { describe, expect, it } from "vitest";
import { newCardState, nextCardState, replayCard, type ReviewEvent } from "./index";

const t0 = new Date("2026-01-01T10:00:00Z");
const at = (days: number) => new Date(t0.getTime() + days * 864e5);

describe("replayCard", () => {
  const reviews: ReviewEvent[] = [
    { rating: 3, reviewedAt: at(0) },
    { rating: 3, reviewedAt: at(2) },
    { rating: 1, reviewedAt: at(6) },
  ];

  it("is independent of input order (late-arriving offline reviews)", () => {
    const a = replayCard(reviews, t0);
    const b = replayCard([...reviews].reverse(), t0);
    expect(b).toEqual(a);
  });

  it("matches incremental application", () => {
    let s = newCardState(t0);
    for (const r of reviews) s = nextCardState(s, r.rating, r.reviewedAt);
    expect(replayCard(reviews, t0)).toEqual(s);
  });

  it("counts reps and lapses", () => {
    const s = replayCard(reviews, t0);
    expect(s.reps).toBe(3);
    expect(s.lapses).toBe(1);
  });

  it("no reviews gives a fresh card", () => {
    expect(replayCard([], t0).reps).toBe(0);
  });
});
