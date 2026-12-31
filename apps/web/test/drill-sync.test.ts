import "fake-indexeddb/auto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@tilchi/db";
import { buildVerbDrill, type DrillRef } from "@tilchi/lang-ru/drill";
import { getDb } from "@/lib/offline/db";
import { recordDrill } from "@/lib/offline/mutations";
import { applyOps, DRILL_XP_PER_DAY } from "@/server/sync/apply";
import { id, makeWorld, type World } from "./fixtures";

let w: World, learnerId: string;
const DAY = 864e5, now = new Date("2026-03-10T12:00:00Z");

beforeAll(async () => {
  w = await makeWorld();
  await prisma.language.upsert({ where: { code: "ru" }, create: { code: "ru", name: "Rus tili" }, update: {} });
  learnerId = (await prisma.languageLearner.create({ data: { profileId: w.profile.id, languageCode: "ru" } })).id;
});
afterAll(async () => { await prisma.$disconnect(); });

const gap: DrillRef = { k: "verb", verb: "chitat", tense: "present", subject: 0, ask: "type" };
const drill = (answers: { ref: DrillRef; text: string }[], at = now, over: object = {}) =>
  ({ id: id(), type: "drill", createdAt: at.toISOString(), learnerId, answers, ...over });
const allRight = (n: number) => buildVerbDrill({ tenses: ["present", "past", "future"] }, n).map((q) => ({ ref: q.ref, text: q.answer }));
const learner = () => prisma.languageLearner.findUniqueOrThrow({ where: { id: learnerId } });

describe("grammar drills", () => {
  it("the server checks the answers itself; nothing right earns nothing", async () => {
    const op = drill([{ ref: gap, text: "читаешь" }], now, { correct: 1, xp: 50 });
    expect((await applyOps(w.profile.id, [op], now))[0]!.status).toBe("applied");
    expect(await learner()).toMatchObject({ xpTotal: 0, streakDays: 0 });
  });

  it("gives 1 XP for each different question answered right, once per op", async () => {
    const op = drill([{ ref: gap, text: "Читаю" }, { ref: gap, text: "читаю" }, { ref: { ...gap, subject: 2 }, text: "читаешь" }]);
    await applyOps(w.profile.id, [op], now);
    expect((await applyOps(w.profile.id, [op], now))[0]!.status).toBe("duplicate");
    expect(await learner()).toMatchObject({ xpTotal: 2, streakDays: 1 });
  });

  it("stops at the daily limit and starts again the next day, which keeps the streak", async () => {
    await applyOps(w.profile.id, [drill(allRight(15)), drill(allRight(15))], now);
    expect((await learner()).xpTotal).toBe(DRILL_XP_PER_DAY);
    const tomorrow = new Date(now.getTime() + DAY);
    await applyOps(w.profile.id, [drill(allRight(5), tomorrow)], tomorrow);
    expect(await learner()).toMatchObject({ xpTotal: DRILL_XP_PER_DAY + 5, streakDays: 2 });
  });

  it("refuses another profile's learner, another language and an unknown shape", async () => {
    const mine = [{ ref: gap, text: "читаю" }];
    expect((await applyOps(w.other.id, [drill(mine)], now))[0]!.reason).toBe("learner_not_found");
    expect((await applyOps(w.profile.id, [drill(mine, now, { learnerId: w.learner.id })], now))[0]!.reason).toBe("learner_not_found");
    expect((await applyOps(w.profile.id, [drill([{ ref: { k: "verb" } as never, text: "x" }])], now))[0]!.reason).toBe("invalid");
  });

  it("what the device queues is accepted as it is", async () => {
    const db = getDb(w.profile.id);
    await recordDrill(db, learnerId, allRight(30), now);
    const [row] = await db.outbox.toArray();
    expect((await applyOps(w.profile.id, [row!.op], now))[0]!.status).toBe("applied");
  });
});
