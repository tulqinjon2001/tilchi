import { describe, expect, it } from "vitest";
import { prisma } from "@tilchi/db";
import { ACCOUNT_CONFIRM, deleteAccount, deleteProfile } from "@/server/profile/delete";
import { pullState } from "@/server/sync/pull";
import { id, makeWorld } from "./fixtures";

const gone = async (w: Awaited<ReturnType<typeof makeWorld>>) => ({
  profile: await prisma.profile.count({ where: { id: w.profile.id } }),
  enrollment: await prisma.bookEnrollment.count({ where: { id: w.enrollment.id } }),
  cards: await prisma.userCard.count({ where: { learnerId: w.learner.id } }),
  ops: await prisma.syncOp.count({ where: { profileId: w.profile.id } }),
});

async function world() {
  const w = await makeWorld();
  await prisma.syncOp.create({ data: { id: id(), profileId: w.profile.id, type: "daily" } });
  return w;
}

describe("deleting my data", () => {
  it("removes a profile with its learning data, only with the right name and owner", async () => {
    const w = await world();
    const stranger = (await prisma.profile.findUniqueOrThrow({ where: { id: w.other.id } })).userId;
    expect(await deleteProfile(stranger, w.profile.id, "P")).toEqual({ ok: false, error: "not_found" });
    expect(await deleteProfile(w.user.id, w.profile.id, "p ")).toEqual({ ok: false, error: "confirm" });
    expect((await deleteProfile(w.user.id, w.profile.id, "P")).ok).toBe(true);
    expect(await gone(w)).toEqual({ profile: 0, enrollment: 0, cards: 0, ops: 0 });
    expect(await prisma.profile.count({ where: { id: w.other.id } })).toBe(1);
  });

  it("removes the whole account", async () => {
    const w = await world();
    expect(await deleteAccount(w.user.id, "yes")).toEqual({ ok: false, error: "confirm" });
    expect(await deleteAccount(w.user.id, ACCOUNT_CONFIRM)).toEqual({ ok: true, data: { profileIds: [w.profile.id] } });
    expect(await gone(w)).toEqual({ profile: 0, enrollment: 0, cards: 0, ops: 0 });
    expect(await prisma.user.count({ where: { id: w.user.id } })).toBe(0);
  });

  it("refuses to delete a staff account", async () => {
    const w = await world();
    await prisma.user.update({ where: { id: w.user.id }, data: { role: "EDITOR" } });
    expect(await deleteAccount(w.user.id, ACCOUNT_CONFIRM)).toEqual({ ok: false, error: "staff" });
  });
});

describe("test results offline", () => {
  it("sends the book outline with published lesson titles and nothing else", async () => {
    const w = await makeWorld();
    const pull = await pullState(w.profile.id, null);
    expect(pull.enrollments[0]!.outline).toEqual([{ title: "C", lessons: [{ id: w.lesson1.id, title: "L1" }, { id: w.lesson2.id, title: "L2" }] }]);
  });
});
