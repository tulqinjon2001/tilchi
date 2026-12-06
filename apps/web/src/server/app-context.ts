import { prisma } from "@tilchi/db";
import { notFound } from "next/navigation";
import { requireProfile } from "./auth/session";

/** Profiles of the signed-in user, for the profile switcher. */
export async function loadShellData() {
  const { session, profile } = await requireProfile();
  const profiles = await prisma.profile.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true },
  });
  return { session, profile, profiles };
}

/**
 * A profile can learn several languages, each with its own level/XP/streak. The learner row
 * is server-owned (clients never create it), so entering /{lang} creates it on first visit.
 */
export async function ensureLearner(profileId: string, languageCode: string) {
  const language = await prisma.language.findUnique({ where: { code: languageCode }, select: { isActive: true } });
  if (!language?.isActive) notFound();
  return prisma.languageLearner.upsert({
    where: { profileId_languageCode: { profileId, languageCode } },
    create: { profileId, languageCode },
    update: {},
  });
}
