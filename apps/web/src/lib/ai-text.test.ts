import { describe, expect, it } from "vitest";
import { evalStatus, formatPairs, parsePairs } from "./ai-text";

describe("parsePairs", () => {
  it("parses lines, ignores blanks, keeps '=>' inside the answer", () => {
    const r = parsePairs("a => b\n\n  c=>d => e  \r\n");
    expect(r.errors).toEqual([]);
    expect(r.pairs).toEqual([["a", "b"], ["c", "d => e"]]);
    expect(parsePairs(formatPairs(r.pairs)).pairs).toEqual(r.pairs);
  });
  it("reports bad lines with their number", () => {
    const r = parsePairs("ok => fine\nno arrow\n=> missing left\nmissing right =>");
    expect(r.pairs).toHaveLength(1);
    expect(r.errors.map((e) => e.slice(0, 8))).toEqual(["2-qator:", "3-qator:", "4-qator:"]);
  });
});

describe("evalStatus", () => {
  const t = (s: string) => new Date(s);
  const cases = (n: number, passed: number, at = "2026-01-02") => Array.from({ length: n }, (_, i) => ({ lastPassed: i < passed, lastRunAt: t(at) }));
  it("ready only with enough cases, all run, >=90%, fresh", () => {
    expect(evalStatus(cases(20, 18), t("2026-01-01"), t("2026-01-01")).ready).toBe(true);
    expect(evalStatus(cases(20, 17), t("2026-01-01"), null).ready).toBe(false); // 85%
    expect(evalStatus(cases(19, 19), t("2026-01-01"), null).ready).toBe(false); // too few
    expect(evalStatus([...cases(19, 19), { lastPassed: null, lastRunAt: null }], t("2026-01-01"), null).ready).toBe(false); // one not run
  });
  it("flags stale when lesson or guide changed after the run", () => {
    expect(evalStatus(cases(20, 20), t("2026-01-03"), null)).toMatchObject({ stale: true, ready: false });
    expect(evalStatus(cases(20, 20), t("2026-01-01"), t("2026-01-05"))).toMatchObject({ stale: true });
  });
});
