import { notFound, redirect } from "next/navigation";
import { getSession } from "@/server/auth/session";
import { canAccess, type AccessLevel } from "./roles";

/**
 * Server-side gate for admin pages and server actions. Signed-out users go to the login
 * page; signed-in users without the role get a 404 so the panel's existence isn't advertised.
 * Always call this inside every server action: hiding a button is not authorization.
 */
export async function requireRole(level: AccessLevel) {
  const session = await getSession();
  if (!session) redirect("/kirish");
  if (!canAccess((session.user as { role?: string }).role, level)) notFound();
  return session;
}

export const requireStaff = () => requireRole("staff");
export const requireAdmin = () => requireRole("admin");

/** For route handlers: returns a status instead of redirecting. */
export async function staffStatus(level: AccessLevel = "staff") {
  const session = await getSession();
  if (!session) return { ok: false as const, status: 401 };
  if (!canAccess((session.user as { role?: string }).role, level)) return { ok: false as const, status: 403 };
  return { ok: true as const, session };
}
