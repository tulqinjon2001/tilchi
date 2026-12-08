import { prisma } from "@tilchi/db";
import { dayOf } from "@/lib/day";
import type { Llm } from "./llm";
import { apiError } from "./own-profile";

export type Usage = "message" | "practice" | "voice" | "tagging";

/** Per account and learning day. Each call costs money or quota; the env variables raise or lower them. */
const DEFAULTS: Record<Usage, number> = { message: 100, practice: 20, voice: 100, tagging: 50 };

export function limitOf(kind: Usage): number {
  const set = Number(process.env[`AI_LIMIT_${kind.toUpperCase()}`] || NaN);
  return Number.isInteger(set) && set >= 0 ? set : DEFAULTS[kind];
}

/**
 * Take one use out of today's allowance before paying for the call, so parallel requests cannot
 * overrun it. Returns how to give it back, or null when the allowance is spent.
 */
export async function takeUse(userId: string, kind: Usage, now = new Date()): Promise<(() => Promise<unknown>) | null> {
  const key = { userId, day: dayOf(now), kind };
  await prisma.aiUsage.createMany({ data: [key], skipDuplicates: true });
  const taken = await prisma.aiUsage.updateMany({ where: { ...key, count: { lt: limitOf(kind) } }, data: { count: { increment: 1 } } });
  if (!taken.count) return null;
  return () => prisma.aiUsage.updateMany({ where: { ...key, count: { gt: 0 } }, data: { count: { decrement: 1 } } });
}

/** Run a request against the allowance. A request that ends in an error does not count. */
export async function withLimit(userId: string, kind: Usage, run: () => Promise<Response>): Promise<Response> {
  const giveBack = await takeUse(userId, kind);
  if (!giveBack) return apiError("limit", 429);
  let response: Response;
  try {
    response = await run();
  } catch (e) {
    await giveBack();
    throw e;
  }
  if (!response.ok) await giveBack();
  return response;
}

/** For background work: the allowance is spent only if the model is really asked. */
export function limited(llm: Llm, userId: string, kind: Usage): Llm {
  const guard = async <T>(call: () => Promise<T>): Promise<T> => {
    const giveBack = await takeUse(userId, kind);
    if (!giveBack) throw new Error(`daily ${kind} limit reached`);
    try {
      return await call();
    } catch (e) {
      await giveBack();
      throw e;
    }
  };
  return { text: (o) => guard(() => llm.text(o)), object: (o) => guard(() => llm.object(o)) };
}
