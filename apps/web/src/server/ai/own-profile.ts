import { NextResponse } from "next/server";
import { prisma } from "@tilchi/db";
import { getSession } from "../auth/session";
import { hasConsent } from "../consent";

export const apiError = (code: string, status: number) => NextResponse.json({ error: code }, { status });

/** The profile named in the request, if the signed-in user owns it; otherwise the error response. */
export async function ownProfile(profileId: unknown): Promise<{ id: string; userId: string } | Response> {
  const session = await getSession();
  if (!session) return apiError("unauthorized", 401);
  // These requests send the learner's words to outside services.
  if (!(await hasConsent(session.user.id))) return apiError("consent", 403);
  if (typeof profileId !== "string") return apiError("invalid", 400);
  const owns = await prisma.profile.findFirst({ where: { id: profileId, userId: session.user.id }, select: { id: true, userId: true } });
  return owns ?? apiError("forbidden", 403);
}
