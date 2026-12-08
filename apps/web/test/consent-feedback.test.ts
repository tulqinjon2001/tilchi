import { afterAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@tilchi/db";
import { POST as createProfile } from "@/app/api/profiles/route";
import { getSession } from "@/server/auth/session";
import { giveConsent, hasConsent } from "@/server/consent";
import { FEEDBACK_PER_DAY, listFeedback, sendFeedback } from "@/server/feedback";
import { ownProfile } from "@/server/ai/own-profile";
import { makeWorld } from "./fixtures";

vi.mock("@/server/auth/session", () => ({ getSession: vi.fn() }));
afterAll(async () => { await prisma.$disconnect(); });

const as = (userId: string) => vi.mocked(getSession).mockResolvedValue({ user: { id: userId } } as never);
const create = () => createProfile(new Request("http://x", { method: "POST", body: JSON.stringify({ name: "Ali" }) }));

describe("consent", () => {
  it("is needed before a profile exists or anything goes to the AI, also after the terms change", async () => {
    const w = await makeWorld();
    await prisma.user.update({ where: { id: w.user.id }, data: { consentVersion: null } });
    as(w.user.id);
    expect(await hasConsent(w.user.id)).toBe(false);
    expect((await create()).status).toBe(403);
    expect(((await ownProfile(w.profile.id)) as Response).status).toBe(403);

    await giveConsent(w.user.id);
    expect((await create()).status).toBe(201);
    expect(await ownProfile(w.profile.id)).toMatchObject({ id: w.profile.id });

    await prisma.user.update({ where: { id: w.user.id }, data: { consentVersion: "2020-01-01" } });
    expect(await hasConsent(w.user.id)).toBe(false);
  });
});

describe("feedback", () => {
  it("keeps short messages, limits them per day and disappears with the account", async () => {
    const w = await makeWorld();
    const noon = new Date("2031-05-01T07:00:00Z");
    expect(await sendFeedback(w.user.id, " a ", noon)).toBe("invalid");
    expect(await sendFeedback(w.user.id, 5, noon)).toBe("invalid");
    expect(await sendFeedback(w.user.id, "x".repeat(1001), noon)).toBe("invalid");
    for (let i = 0; i < FEEDBACK_PER_DAY; i++) expect(await sendFeedback(w.user.id, `fikr ${i}`, noon)).toBe("sent");
    expect(await sendFeedback(w.user.id, "yana", noon)).toBe("limit");
    expect(await sendFeedback(w.user.id, "ertasi kuni", new Date("2031-05-02T07:00:00Z"))).toBe("sent");
    const listed = (await listFeedback())[0]!;
    expect(Object.keys(listed).sort()).toEqual(["createdAt", "handledAt", "id", "message"]);

    await prisma.user.delete({ where: { id: w.user.id } });
    expect(await prisma.feedback.count({ where: { userId: w.user.id } })).toBe(0);
  });
});
