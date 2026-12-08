import { NextResponse } from "next/server";
import { prisma } from "@tilchi/db";
import { getSession } from "@/server/auth/session";
import { placementTurn } from "@/server/placement/run";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { profileId?: unknown } | null;
  if (typeof body?.profileId !== "string") return NextResponse.json({ error: "invalid" }, { status: 400 });
  const owns = await prisma.profile.findFirst({ where: { id: body.profileId, userId: session.user.id }, select: { id: true } });
  if (!owns) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const r = await placementTurn(owns.id, body);
  if (r.ok) return NextResponse.json(r.data);
  const status = r.error === "invalid" ? 400 : r.error === "no_questions" ? 404 : 409;
  return NextResponse.json({ error: r.error }, { status });
}
