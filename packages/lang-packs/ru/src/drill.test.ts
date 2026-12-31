import { describe, expect, it } from "vitest";
import { ADJECTIVES, CASES, NOUNS } from "./cases";
import { buildCaseDrill, buildVerbDrill, checkDrill, drillQuestion, sameForm, type DrillQuestion } from "./drill";
import { group, VERBS } from "./verbs";

function seeded(seed: number) {
  return () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
}
const many = (make: (rng: () => number) => DrillQuestion[]) => Array.from({ length: 40 }, (_, i) => make(seeded(i + 1))).flat();
const allCases = CASES.map((c) => c.id);

describe("word data", () => {
  it("has complete tables and one stress mark at most in a word", () => {
    expect([VERBS.length, NOUNS.length, ADJECTIVES.length]).toEqual([49, 30, 17]);
    const forms = [...VERBS.flatMap((v) => [v.inf, ...v.conj, ...v.past, ...(v.imp ?? [])]), ...NOUNS.flatMap((n) => [...n.sg, ...n.pl])];
    for (const f of forms) expect(f).toMatch(/^[а-яё]+(\u0301[а-яё]*)?$/);
    for (const n of NOUNS) expect([n.sg.length, n.pl.length], n.id).toEqual([6, 6]);
  });
  it("tells the conjugations apart", () => {
    const of = (id: string) => group(VERBS.find((v) => v.id === id)!);
    expect([of("chitat"), of("govorit"), of("uchitsya"), of("khotet")]).toEqual(["1", "2", "2", "irr"]);
  });
});

describe("generated questions", () => {
  const verbs = many((rng) => buildVerbDrill({ tenses: ["present", "past", "future"] }, 20, rng));
  const cases = many((rng) => buildCaseDrill({ cases: allCases, numbers: ["sg", "pl"], adjectives: rng() < 0.5 }, 20, rng));

  it("fills the drill and accepts exactly one of the options", () => {
    expect([verbs.length, cases.length]).toEqual([800, 800]);
    for (const q of [...verbs, ...cases]) {
      expect(checkDrill(q.ref, q.answer)).toBe(true);
      if (!q.options) continue;
      expect(q.options.length, q.full).toBeGreaterThan(1);
      expect(q.options.filter((o) => checkDrill(q.ref, o)), q.full).toHaveLength(1);
    }
  });
  it("leaves no placeholder in what the learner sees", () => {
    for (const q of [...verbs, ...cases]) expect([q.before, q.after, q.full, q.uz, q.rule].join(" ")).not.toMatch(/[{}']|undefined/);
  });
  it("never repeats a question within one drill", () => {
    const one = buildVerbDrill({ tenses: ["past"], verbs: ["chitat"] }, 30, seeded(3));
    expect(one.length).toBeGreaterThan(10);
    expect(new Set(one.map((q) => JSON.stringify(q.ref))).size).toBe(one.length);
  });
  it("skips the present of a perfective verb", () => {
    expect(buildVerbDrill({ tenses: ["present"], verbs: ["sdelat"] }, 5)).toEqual([]);
    expect(drillQuestion({ k: "verb", verb: "sdelat", tense: "present", subject: 0, ask: "type" })).toBeNull();
  });
});

describe("grammar", () => {
  const full = (noun: string, c: (typeof allCases)[number], num: "sg" | "pl", sentence: number, adj?: string) =>
    drillQuestion({ k: "case", noun, adj, case: c, num, sentence, ask: "type" })!.full.replace(/\u0301/g, "");
  it("picks о/об, с/со and the animate accusative", () => {
    expect(full("okno", "prep", "sg", 0)).toBe("Я думаю об окне.");
    expect(full("dom", "prep", "sg", 0)).toBe("Я думаю о доме.");
    expect(full("stol", "ins", "sg", 0)).toBe("Я рядом со столом.");
    expect(full("sestra", "ins", "sg", 1)).toBe("Мы гуляем с сестрой.");
    expect(full("brat", "acc", "sg", 0, "novyy")).toBe("Я вижу нового брата.");
    expect(full("dom", "acc", "sg", 0, "bolshoy")).toBe("Я вижу большой дом.");
  });
  it("translates дорогой by what it describes", () => {
    const uz = (noun: string) => drillQuestion({ k: "case", noun, adj: "dorogoy", case: "nom", num: "sg", sentence: 0, ask: "type" })!.uz;
    expect([uz("otets"), uz("stol")]).toEqual(["Bu — aziz ota.", "Bu — qimmat stol."]);
  });
  it("agrees the past with the speaker", () => {
    expect(checkDrill({ k: "verb", verb: "idti", tense: "past", subject: 1, ask: "type" }, "шла")).toBe(true);
    expect(checkDrill({ k: "verb", verb: "idti", tense: "past", subject: 0, ask: "type" }, "шла")).toBe(false);
  });
  it("forgives stress, ё, capitals and spaces, not letters", () => {
    expect(sameForm("Живешь ", "живёшь")).toBe(true);
    expect(sameForm("читает", "чита́ет")).toBe(true);
    expect(sameForm("читаит", "чита́ет")).toBe(false);
  });
});
