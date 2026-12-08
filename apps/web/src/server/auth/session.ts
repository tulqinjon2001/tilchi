import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@tilchi/db";
import { hasConsent } from "../consent";
import { auth } from "./index";

export const PROFILE_COOKIE = "tilchi_profile";

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

/** Session or redirect to the login page. */
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/kirish");
  return session;
}

/** Currently selected profile, verified to belong to the signed-in user. */
export async function getCurrentProfile(userId: string) {
  const id = (await cookies()).get(PROFILE_COOKIE)?.value;
  if (!id) return null;
  return prisma.profile.findFirst({ where: { id, userId } });
}

/** Signed in and agreed to the current terms. */
export async function requireConsent() {
  const session = await requireSession();
  if (!(await hasConsent(session.user.id))) redirect("/rozilik");
  return session;
}

export async function requireProfile() {
  const session = await requireConsent();
  const profile = await getCurrentProfile(session.user.id);
  if (!profile) redirect("/profillar");
  return { session, profile };
}
