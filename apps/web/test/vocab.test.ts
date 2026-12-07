import "fake-indexeddb/auto";
import { describe, expect, it, beforeEach, afterAll } from "vitest";
import { prisma } from "@tilchi/db";
import { TilchiDb } from "@/lib/offline/db";
import { applyPull } from "@/lib/offline/sync";
import { pullState } from "@/server/sync/pull";
import { addManualCard, deleteManualCard } from "@/server/srs/manual";
import { makeWorld, type World } from "./fixtures";

let w: World;
let code: string;

beforeEach(async () => {
  w = await makeWorld();
  code = (await prisma.languageLearner.findUniqueOrThrow({ where: { id: w.learner.id } })).languageCode;
  await prisma.language.update({ where: { code }, data: { isActive: true } });
});
afterAll(async () => { await prisma.$disconnect(); });

const add = (front: string, back = "x", profileId = w.profile.id) => addManualCard(profileId, { languageCode: code, front, back });

describe("words added by hand", () => {
  it("creates a trimmed, new card for this learner", async () => {
    const r = await add("  river ", " daryo ");
    if (!r.ok) throw new Error(r.error);
    expect(await prisma.userCard.findUnique({ where: { id: r.data.id } })).toMatchObject({
      learnerId: w.learner.id, customFront: "river", customBack: "daryo", source: "manual", state: 0,
    });
  });

  it("refuses duplicates (also of book words), blanks and unknown languages", async () => {
    const word = await prisma.word.create({ data: { languageCode: code, lemma: "Cat", translation: "mushuk" } });
    await prisma.userCard.create({ data: { learnerId: w.learner.id, wordId: word.id, source: "lesson" } });
    expect(await add("cat")).toMatchObject({ ok: false, error: "duplicate" });
    await add("100% sure");
    expect(await add("100% SURE")).toMatchObject({ error: "duplicate" });
    expect((await add("100x sure")).ok).toBe(true); // % is not a wildcard
    expect(await add("   ")).toMatchObject({ error: "invalid" });
    expect(await addManualCard(w.profile.id, { languageCode: "nope", front: "a", back: "b" })).toMatchObject({ error: "invalid" });
  });

  it("two requests at once make one card", async () => {
    const results = await Promise.all([add("twice"), add("twice")]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await prisma.userCard.count({ where: { learnerId: w.learner.id, customFront: "twice" } })).toBe(1);
  });

  it("only the owner can delete, and only hand-added words", async () => {
    const r = await add("mine");
    if (!r.ok) throw new Error(r.error);
    expect((await deleteManualCard(w.other.id, r.data.id)).ok).toBe(false);
    const word = await prisma.word.create({ data: { languageCode: code, lemma: "book", translation: "kitob" } });
    const lessonCard = await prisma.userCard.create({ data: { learnerId: w.learner.id, wordId: word.id, source: "lesson" } });
    expect((await deleteManualCard(w.profile.id, lessonCard.id)).ok).toBe(false);
    expect((await deleteManualCard(w.profile.id, r.data.id)).ok).toBe(true);
  });

  it("a deletion reaches other devices on their next sync", async () => {
    const r = await add("gone");
    if (!r.ok) throw new Error(r.error);
    const db = new TilchiDb(`${w.profile.id}-vocab`);
    const first = await pullState(w.profile.id, null);
    await applyPull(db, first);
    expect(await db.cards.get(r.data.id)).toBeDefined();
    await deleteManualCard(w.profile.id, r.data.id);
    await applyPull(db, await pullState(w.profile.id, new Date(first.cursor)));
    expect(await db.cards.get(r.data.id)).toBeUndefined();
    expect(await db.cards.get(w.card.id)).toBeDefined(); // unchanged cards stay
  });
});
