import { prisma } from "@tilchi/db";
import { PRIVACY_VERSION } from "@/lib/privacy";

/** Whether this account's adult agreed to the current terms. Nothing about a learner is kept without it. */
export async function hasConsent(userId: string): Promise<boolean> {
  return (await prisma.user.count({ where: { id: userId, consentVersion: PRIVACY_VERSION } })) > 0;
}

export async function giveConsent(userId: string, now = new Date()): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { consentVersion: PRIVACY_VERSION, consentAt: now } });
}
