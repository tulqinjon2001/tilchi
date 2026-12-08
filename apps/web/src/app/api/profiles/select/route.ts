import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@tilchi/db";
import { hasConsent } from "@/server/consent";
import { getSession, PROFILE_COOKIE } from "@/server/auth/session";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!(await hasConsent(session.user.id))) return NextResponse.json({ error: "consent" }, { status: 403 });
  const parsed = z.object({ profileId: z.string().min(1) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });

  // Ownership check: a profile can only be selected by its own user.
  const profile = await prisma.profile.findFirst({
    where: { id: parsed.data.profileId, userId: session.user.id },
    select: { id: true },
  });
  if (!profile) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const res = NextResponse.json({ ok: true });
  res.cookies.set(PROFILE_COOKIE, profile.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
