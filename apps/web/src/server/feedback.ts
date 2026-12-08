import { prisma } from "@tilchi/db";
import { z } from "zod";
import { dayBounds, dayOf } from "@/lib/day";

export const FEEDBACK_MAX = 1000;
/** Per account and day: enough for a real tester, not enough to fill the database. */
export const FEEDBACK_PER_DAY = 10;

const message = z.string().trim().min(3).max(FEEDBACK_MAX);

export async function sendFeedback(userId: string, input: unknown, now = new Date()): Promise<"sent" | "invalid" | "limit"> {
  const text = message.safeParse(input);
  if (!text.success) return "invalid";
  const { from, to } = dayBounds(dayOf(now));
  if ((await prisma.feedback.count({ where: { userId, createdAt: { gte: from, lt: to } } })) >= FEEDBACK_PER_DAY) return "limit";
  await prisma.feedback.create({ data: { userId, message: text.data, createdAt: now } });
  return "sent";
}

/** For the admin panel: the words only, no name or phone. Unread first, then newest. */
export function listFeedback() {
  return prisma.feedback.findMany({
    orderBy: [{ handledAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
    take: 200,
    select: { id: true, message: true, createdAt: true, handledAt: true },
  });
}
