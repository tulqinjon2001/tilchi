import { NextResponse } from "next/server";
import { prisma } from "@tilchi/db";
import { getSession } from "@/server/auth/session";
import { runSync } from "@/server/sync";
import { syncRequest } from "@/lib/sync/ops";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const parsed = syncRequest.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { profileId, ops, since } = parsed.data;

  // The profile in the body must belong to the signed-in user.
  const owns = await prisma.profile.findFirst({ where: { id: profileId, userId: session.user.id }, select: { id: true } });
  if (!owns) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  return NextResponse.json(await runSync(profileId, { ops, since }));
}
