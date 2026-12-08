import { DEFAULT_SETTINGS } from "@/lib/settings";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@tilchi/db";
import { hasConsent } from "@/server/consent";
import { getSession } from "@/server/auth/session";

const MAX_PROFILES = 6;
const createSchema = z.object({
  name: z.string().trim().min(1).max(40),
  avatar: z.string().max(200).optional(),
});


export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const profiles = await prisma.profile.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, avatar: true },
  });
  return NextResponse.json({ profiles });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!(await hasConsent(session.user.id))) return NextResponse.json({ error: "consent" }, { status: 403 });
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const count = await prisma.profile.count({ where: { userId: session.user.id } });
  if (count >= MAX_PROFILES) return NextResponse.json({ error: "limit" }, { status: 409 });

  const profile = await prisma.profile.create({
    data: { userId: session.user.id, name: parsed.data.name, avatar: parsed.data.avatar, settings: DEFAULT_SETTINGS },
    select: { id: true, name: true, avatar: true },
  });
  return NextResponse.json({ profile }, { status: 201 });
}
