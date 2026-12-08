import { describe, expect, it } from "vitest";
import { prisma } from "@tilchi/db";
import { deletePlacementQuestion, savePlacementQuestion } from "@/server/admin/placement-admin";
import { placementTurn, type PlacementReply } from "@/server/placement/run";
import { makeWorld } from "./fixtures";

const SEED = "seed-0001";

async function worldWithQuestions() {
  const w = await makeWorld();
  const languageCode = w.learner.languageCode;
  for (const level of ["A0", "A1", "A2"]) {
    for (let i = 0; i < 3; i++) {
      const r = await savePlacementQuestion(null, {
        languageCode, level, skill: "grammar",
        payload: JSON.stringify({ kind: "choice", prompt: `${level} ${i}`, options: ["no", "yes"], answer: [1] }),
      });
      if (!r.ok) throw new Error(r.error);
    }
  }
  return { ...w, languageCode };
}

async function play(profileId: string, languageCode: string, selected: number | null) {
  const answers: unknown[] = [];
  const replies: PlacementReply[] = [];
  for (let i = 0; i < 20; i++) {
    const r = await placementTurn(profileId, { languageCode, seed: SEED, answers });
    if (!r.ok) throw new Error(r.error);
    replies.push(r.data);
    if (r.data.done) return { last: r.data, replies, answers };
    answers.push({ questionId: r.data.question.id, answer: selected === null ? null : { kind: "choice", selected: [selected] } });
  }
  throw new Error("test never ends");
}

describe("placement test on the server", () => {
  it("grades on the server, saves the level and never sends answer keys", async () => {
    const w = await worldWithQuestions();
    const { last, replies } = await play(w.profile.id, w.languageCode, 1);
    expect(last.level).toBe("A2");
    expect(last.books).toHaveLength(0); // the fixture book has no published edition
    expect(JSON.stringify(replies)).not.toContain('"answer"');
    const learner = await prisma.languageLearner.findUniqueOrThrow({ where: { id: w.learner.id } });
    expect(learner.level).toBe("A2");
    expect(learner.placementAt).not.toBeNull();
  });

  it("allows a retake and counts 'I don't know' as wrong", async () => {
    const w = await worldWithQuestions();
    await play(w.profile.id, w.languageCode, 1);
    expect((await play(w.profile.id, w.languageCode, null)).last.level).toBe("A0");
  });

  it("saves nothing before the end and asks to restart when a question is gone", async () => {
    const w = await worldWithQuestions();
    const first = await placementTurn(w.profile.id, { languageCode: w.languageCode, seed: SEED, answers: [] });
    if (!first.ok || first.data.done) throw new Error("expected a question");
    await deletePlacementQuestion(first.data.question.id);
    const answers = [{ questionId: first.data.question.id, answer: null }];
    expect(await placementTurn(w.profile.id, { languageCode: w.languageCode, seed: SEED, answers })).toEqual({ ok: false, error: "restart" });
    expect((await prisma.languageLearner.findUniqueOrThrow({ where: { id: w.learner.id } })).placementAt).toBeNull();
  });

  it("reports a language without questions and rejects bad input", async () => {
    const w = await makeWorld();
    expect(await placementTurn(w.profile.id, { languageCode: w.learner.languageCode, seed: SEED, answers: [] })).toEqual({ ok: false, error: "no_questions" });
    expect(await placementTurn(w.profile.id, { languageCode: "zz", seed: SEED, answers: [] })).toEqual({ ok: false, error: "invalid" });
  });

  it("validates admin questions", async () => {
    const base = { languageCode: "xx", level: "A1", skill: "vocab" };
    expect((await savePlacementQuestion(null, { ...base, payload: "{" })).ok).toBe(false);
    expect((await savePlacementQuestion(null, { ...base, payload: '{"kind":"essay"}' })).ok).toBe(false);
    const outOfRange = '{"kind":"choice","prompt":"p","options":["a","b"],"answer":[2]}';
    expect((await savePlacementQuestion(null, { ...base, payload: outOfRange })).ok).toBe(false);
  });
});
