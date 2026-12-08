import { prisma, type Prisma } from "@tilchi/db";
import { readSettings, settingsSchema } from "@/lib/settings";
import { fail, ok, type Result } from "../admin/result";

/** Caller has already established that the profile belongs to the signed-in user. */
export async function saveSettings(profileId: string, raw: unknown): Promise<Result> {
  const p = settingsSchema.safeParse(raw);
  if (!p.success) return fail("invalid");
  const current = await prisma.profile.findUniqueOrThrow({ where: { id: profileId }, select: { settings: true } });
  const settings = { ...(current.settings as object), ...readSettings(p.data) };
  await prisma.profile.update({ where: { id: profileId }, data: { settings: settings as Prisma.InputJsonValue } });
  return ok(undefined);
}
