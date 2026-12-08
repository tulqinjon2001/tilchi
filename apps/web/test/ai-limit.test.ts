import { prisma } from "@tilchi/db";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as practice } from "@/app/api/ai/practice/route";
import { POST as words } from "@/app/api/ai/words/route";
import { limited, limitOf, takeUse, withLimit } from "@/server/ai/limit";
import type { Llm } from "@/server/ai/llm";
import { getSession } from "@/server/auth/session";
import { makeWorld, type World } from "./fixtures";

vi.mock("@/server/auth/session", () => ({ getSession: vi.fn() }));
vi.mock("@/server/ai/llm", () => ({
  AiNotConfigured: class extends Error {},
  getLlm: () => ({ text: async () => "", object: async () => ({ items: [{ kind: "fill", prompt: "I ___ Ali.", answers: ["am"] }] }) }),
}));

afterEach(() => vi.unstubAllEnvs());

const used = async (userId: string, kind: string) =>
  (await prisma.aiUsage.findMany({ where: { userId, kind } })).reduce((n, r) => n + r.count, 0);
const as = (w: World) => vi.mocked(getSession).mockResolvedValue({ user: { id: w.user.id } } as never);
const call = (route: (r: Request) => Promise<Response>, body: object) =>
  route(new Request("http://x", { method: "POST", body: JSON.stringify(body) }));

describe("AI limits", () => {
  it("stops at the allowance, even for parallel requests, and starts again the next day", async () => {
    const w = await makeWorld();
    vi.stubEnv("AI_LIMIT_MESSAGE", "3");
    const now = new Date("2026-01-01T10:00:00Z");
    const taken = await Promise.all(Array.from({ length: 8 }, () => takeUse(w.user.id, "message", now)));
    expect(taken.filter(Boolean)).toHaveLength(3);
    expect(await takeUse(w.user.id, "message", new Date("2026-01-02T10:00:00Z"))).not.toBeNull();
    expect(await takeUse(w.user.id, "voice", now)).not.toBeNull(); // counted apart
  });

  it("has defaults, and ignores a broken setting", () => {
    expect(limitOf("practice")).toBe(20);
    vi.stubEnv("AI_LIMIT_PRACTICE", "many");
    expect(limitOf("practice")).toBe(20);
    vi.stubEnv("AI_LIMIT_PRACTICE", "0");
    expect(limitOf("practice")).toBe(0);
  });

  it("does not count a request that failed", async () => {
    const w = await makeWorld();
    await withLimit(w.user.id, "message", async () => new Response(null, { status: 502 }));
    await expect(withLimit(w.user.id, "message", async () => { throw new Error("x"); })).rejects.toThrow("x");
    expect(await used(w.user.id, "message")).toBe(0);
    const down: Llm = { text: async () => "", object: async () => { throw new Error("503"); } };
    await expect(limited(down, w.user.id, "tagging").object({} as never)).rejects.toThrow("503");
    expect(await used(w.user.id, "tagging")).toBe(0);
  });

  it("is enforced by the routes, per account", async () => {
    const w = await makeWorld();
    as(w);
    vi.stubEnv("AI_LIMIT_PRACTICE", "1");
    const body = { profileId: w.profile.id, enrollmentId: w.enrollment.id, lessonId: w.lesson1.id };
    expect((await call(practice, body)).status).toBe(200);
    const refused = await call(practice, body);
    expect([refused.status, await refused.json()]).toEqual([429, { error: "limit" }]);
    // A second profile of the same account shares the allowance.
    const sibling = await prisma.profile.create({ data: { userId: w.user.id, name: "S", settings: {} } });
    expect((await call(practice, { ...body, profileId: sibling.id })).status).toBe(429);

    vi.stubEnv("AI_LIMIT_MESSAGE", "0");
    expect((await call(words, { profileId: w.profile.id, lang: "en", text: "hi" })).status).toBe(429);
  });
});
