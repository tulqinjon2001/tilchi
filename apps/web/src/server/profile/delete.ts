import { prisma } from "@tilchi/db";
import { fail, ok, type Result } from "../admin/result";

/** SyncOp and Event have no relation to Profile, so the cascade does not reach them. */
async function forget(profileIds: string[]) {
  await prisma.syncOp.deleteMany({ where: { profileId: { in: profileIds } } });
  await prisma.event.deleteMany({ where: { profileId: { in: profileIds } } });
}

/** Delete one profile with all its learning data. Irreversible. */
export async function deleteProfile(userId: string, profileId: string, typedName: string): Promise<Result<null>> {
  const profile = await prisma.profile.findFirst({ where: { id: profileId, userId }, select: { name: true } });
  if (!profile) return fail("not_found");
  if (typedName.trim() !== profile.name) return fail("confirm");
  await forget([profileId]);
  await prisma.profile.delete({ where: { id: profileId } });
  return ok(null);
}

export const ACCOUNT_CONFIRM = "TASDIQLAYMAN";

/** Delete the account: every profile, session and sign-in method. Irreversible. */
export async function deleteAccount(userId: string, typed: string): Promise<Result<{ profileIds: string[] }>> {
  if (typed.trim() !== ACCOUNT_CONFIRM) return fail("confirm");
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, phone: true, profiles: { select: { id: true } } } });
  if (!user) return fail("not_found");
  // Staff accounts are removed by an admin, so nobody locks the content team out by accident.
  if (user.role !== "USER") return fail("staff");
  const profileIds = user.profiles.map((p) => p.id);
  await forget(profileIds);
  if (user.phone) await prisma.verification.deleteMany({ where: { identifier: { endsWith: user.phone } } });
  await prisma.user.delete({ where: { id: userId } });
  return ok({ profileIds });
}
