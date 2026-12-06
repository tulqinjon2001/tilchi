import { describe, expect, it } from "vitest";
import { checkPublishRules, type PublishInput } from "./publish-rules";
import { canTransition, isEditable } from "./status";

const now = new Date("2026-06-01T00:00:00Z");
const earlier = new Date("2026-05-01T00:00:00Z");
const later = new Date("2026-05-20T00:00:00Z");

const choice = { kind: "choice", prompt: "q", options: ["a", "b"], answer: [0] };
const cases = (n: number, passed = n, runAt: Date | null = later) =>
  Array.from({ length: n }, (_, i) => ({ lastPassed: runAt ? i < passed : null, lastRunAt: runAt }));

/** A fully valid edition: the baseline each test mutates. */
function valid(): PublishInput {
  return {
    book: {
      title: "B", description: "d", levelFrom: "A0", levelTo: "A1",
      contributors: [
        { role: "AUTHOR", holder: { name: "Au", bio: "bio" } },
        { role: "PUBLISHER", holder: { name: "Pub", bio: "bio" } },
      ],
    },
    licenses: [{ expiresAt: new Date("2027-01-01"), documentUrl: "private/doc.pdf" }],
    chapters: [{
      id: "c1", title: "C1",
      lessons: [{
        id: "l1", title: "L1", passScore: 0.7, updatedAt: earlier,
        steps: [
          { id: "s1", type: "material", payload: { text: "hi", images: [] } },
          { id: "s2", type: "explain", payload: { markdown: "x" } },
          { id: "s3", type: "quiz", payload: { items: [choice] } },
        ],
        aiGuide: { goals: "g", grammarNotes: "n", scopeLimits: "s", answerKeys: [{ q: 1 }], updatedAt: earlier },
        evalCases: cases(20),
      }],
    }],
  };
}
const codes = (i: PublishInput) => checkPublishRules(i, now).map((x) => x.code);
const lesson = (i: PublishInput) => i.chapters[0]!.lessons[0]!;

describe("publish rules", () => {
  it("a complete edition has no issues", () => {
    expect(checkPublishRules(valid(), now)).toEqual([]);
  });

  it("empty edition / empty chapter", () => {
    const a = valid(); a.chapters = [];
    expect(codes(a)).toContain("structure.empty");
    const b = valid(); b.chapters[0]!.lessons = [];
    expect(codes(b)).toContain("chapter.empty");
  });

  it("lesson needs material, explanation and a quiz", () => {
    const i = valid(); lesson(i).steps = [{ id: "s", type: "material", payload: { text: "x", images: [] } }];
    expect(codes(i)).toEqual(expect.arrayContaining(["lesson.missing_explain", "lesson.missing_quiz"]));
    const none = valid(); lesson(none).steps = [];
    expect(codes(none)).toContain("lesson.no_steps");
  });

  it("invalid or unknown step payloads are reported with their position", () => {
    const i = valid();
    lesson(i).steps[2] = { id: "s3", type: "quiz", payload: { items: [{ kind: "order", tokens: ["a", "b"], answer: ["a", "zzz"] }] } };
    lesson(i).steps.push({ id: "s4", type: "hologram", payload: {} });
    const out = checkPublishRules(i, now);
    expect(out.map((x) => x.code)).toEqual(expect.arrayContaining(["step.invalid", "step.type"]));
    expect(out.find((x) => x.code === "step.invalid")!.message).toContain("3-bosqich");
  });

  it("pass score must be in (0, 1]", () => {
    for (const p of [0, 1.2, -1]) { const i = valid(); lesson(i).passScore = p; expect(codes(i)).toContain("lesson.pass_score"); }
    const ok = valid(); lesson(ok).passScore = 1; expect(codes(ok)).not.toContain("lesson.pass_score");
  });

  it("AI guide: missing, or with empty parts", () => {
    const a = valid(); lesson(a).aiGuide = null; expect(codes(a)).toContain("guide.missing");
    const b = valid(); lesson(b).aiGuide = { goals: " ", grammarNotes: "", scopeLimits: "", answerKeys: {}, updatedAt: earlier };
    expect(codes(b)).toEqual(expect.arrayContaining(["guide.goals", "guide.grammar", "guide.scope", "guide.keys"]));
  });

  describe("AI eval", () => {
    it("needs at least 20 golden questions", () => {
      const i = valid(); lesson(i).evalCases = cases(19); expect(codes(i)).toContain("eval.count");
    });
    it("every case must have been run", () => {
      const i = valid(); lesson(i).evalCases = cases(20, 0, null); expect(codes(i)).toContain("eval.not_run");
    });
    it("90% passes, 85% does not", () => {
      const ok = valid(); lesson(ok).evalCases = cases(20, 18); expect(codes(ok)).toEqual([]);
      const bad = valid(); lesson(bad).evalCases = cases(20, 17); expect(codes(bad)).toContain("eval.failed");
    });
    it("a lesson edited after the last run must be re-evaluated", () => {
      const a = valid(); lesson(a).updatedAt = new Date("2026-05-25"); expect(codes(a)).toContain("eval.stale");
      const b = valid(); lesson(b).aiGuide!.updatedAt = new Date("2026-05-25"); expect(codes(b)).toContain("eval.stale");
    });
    it("uses the OLDEST run: one stale case makes the lesson stale", () => {
      const i = valid(); lesson(i).evalCases[0]!.lastRunAt = new Date("2026-04-01"); lesson(i).updatedAt = new Date("2026-04-15");
      expect(codes(i)).toContain("eval.stale");
    });
  });

  describe("license", () => {
    it("missing / expired / no document", () => {
      const a = valid(); a.licenses = []; expect(codes(a)).toContain("license.missing");
      const b = valid(); b.licenses = [{ expiresAt: new Date("2026-05-31"), documentUrl: "x" }]; expect(codes(b)).toContain("license.expired");
      const c = valid(); c.licenses = [{ expiresAt: null, documentUrl: " " }]; expect(codes(c)).toContain("license.document");
    });
    it("expiry is judged at publish time; a valid license with a document is enough", () => {
      const i = valid(); i.licenses = [
        { expiresAt: new Date("2026-05-31"), documentUrl: "old" },
        { expiresAt: null, documentUrl: "new.pdf" },
      ];
      expect(codes(i)).toEqual([]);
    });
  });

  describe("rights holders", () => {
    it("needs an author and a publisher or rights holder", () => {
      const i = valid(); i.book.contributors = [{ role: "ILLUSTRATOR", holder: { name: "x", bio: "b" } }];
      expect(codes(i)).toEqual(expect.arrayContaining(["holder.author", "holder.owner"]));
    });
    it("every listed holder needs a bio", () => {
      const i = valid(); i.book.contributors[1]!.holder.bio = "  ";
      const out = checkPublishRules(i, now);
      expect(out.map((x) => x.code)).toEqual(["holder.bio"]);
      expect(out[0]!.message).toContain("Pub");
    });
  });

  it("reports levels in the wrong order", () => {
    const i = valid(); i.book.levelFrom = "B1"; i.book.levelTo = "A2"; expect(codes(i)).toContain("book.levels");
  });

  it("collects every problem at once, so editors fix them in one pass", () => {
    const i = valid(); i.licenses = []; lesson(i).aiGuide = null; lesson(i).evalCases = [];
    expect(codes(i).length).toBeGreaterThanOrEqual(3);
  });
});

describe("status transitions", () => {
  it("staff can move DRAFT <-> REVIEW; only admin publishes or archives", () => {
    expect(canTransition("DRAFT", "REVIEW", "EDITOR")).toBe(true);
    expect(canTransition("REVIEW", "DRAFT", "EDITOR")).toBe(true);
    expect(canTransition("REVIEW", "PUBLISHED", "EDITOR")).toBe(false);
    expect(canTransition("REVIEW", "PUBLISHED", "ADMIN")).toBe(true);
    expect(canTransition("PUBLISHED", "ARCHIVED", "ADMIN")).toBe(true);
    expect(canTransition("PUBLISHED", "ARCHIVED", "EDITOR")).toBe(false);
  });
  it("cannot skip review, go backwards from published, or leave archive", () => {
    expect(canTransition("DRAFT", "PUBLISHED", "ADMIN")).toBe(false);
    expect(canTransition("PUBLISHED", "DRAFT", "ADMIN")).toBe(false);
    expect(canTransition("ARCHIVED", "DRAFT", "ADMIN")).toBe(false);
  });
  it("only draft and review editions are editable", () => {
    expect(["DRAFT", "REVIEW"].every((s) => isEditable(s as never))).toBe(true);
    expect(["PUBLISHED", "ARCHIVED"].some((s) => isEditable(s as never))).toBe(false);
  });
});
