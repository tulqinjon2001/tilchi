import { describe, expect, it } from "vitest";
import type { DrillRef } from "@tilchi/lang-ru/drill";
import { addDrillStats, weakTopics } from "./drill-stats";

const verb = (id: string): DrillRef => ({ k: "verb", verb: id, tense: "past", subject: 0, ask: "type" });

describe("drill stats", () => {
  it("offers what is answered wrong too often, the worst first", () => {
    const one = addDrillStats({}, [{ ref: verb("znat"), ok: true }, { ref: verb("pit"), ok: true }, { ref: verb("pit"), ok: false }, { ref: verb("idti"), ok: false }]);
    expect(weakTopics(one, "verb")).toEqual(["idti", "pit"]);
    expect(weakTopics(one, "case")).toEqual([]);
    const later = addDrillStats(one, Array.from({ length: 8 }, () => ({ ref: verb("pit"), ok: true })));
    expect(weakTopics(later, "verb")).toEqual(["idti"]);
  });
});
