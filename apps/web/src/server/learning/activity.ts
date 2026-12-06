import type { Prisma } from "@tilchi/db";
import { dayDate } from "@/lib/day";
import { streakFrom } from "./streak";

type Tx = Prisma.TransactionClient;

export async function learnerFor(tx: Tx, profileId: string, languageCode: string): Promise<string> {
  const row = await tx.languageLearner.upsert({
    where: { profileId_languageCode: { profileId, languageCode } },
    create: { profileId, languageCode },
    update: {},
    select: { id: true },
  });
  return row.id;
}

export async function activeDays(tx: Tx, learnerId: string): Promise<string[]> {
  const rows = await tx.dailyStat.findMany({ where: { learnerId, xp: { gt: 0 } }, select: { day: true } });
  return rows.map((r) => r.day.toISOString().slice(0, 10));
}

/** The only writer of XP, streak and daily counters. */
export async function addActivity(
  tx: Tx,
  learnerId: string,
  day: string,
  delta: { xp?: number; cardsReviewed?: number; minutes?: number },
) {
  const { xp = 0, cardsReviewed = 0, minutes = 0 } = delta;
  // Serialize writers of one learner so concurrent syncs never lose an increment or a streak day.
  await tx.$queryRaw`SELECT id FROM "LanguageLearner" WHERE id = ${learnerId} FOR UPDATE`;
  const key = { learnerId_day: { learnerId, day: dayDate(day) } };
  const row = await tx.dailyStat.upsert({
    where: key,
    create: { learnerId, day: dayDate(day), xp, cardsReviewed, minutes: Math.min(minutes, 1440) },
    update: { xp: { increment: xp }, cardsReviewed: { increment: cardsReviewed }, minutes: { increment: minutes } },
  });
  if (row.minutes > 1440) await tx.dailyStat.update({ where: key, data: { minutes: 1440 } });
  if (xp <= 0) return;

  const s = streakFrom(await activeDays(tx, learnerId));
  await tx.languageLearner.update({
    where: { id: learnerId },
    data: { xpTotal: { increment: xp }, streakDays: s.streak, streakFreeze: s.freeze, lastActiveOn: s.last ? dayDate(s.last) : null },
  });
}
