import { NextResponse } from "next/server";
import { prisma } from "@tilchi/db";
import { getSession } from "@/server/auth/session";
import { addManualCard, deleteManualCard } from "@/server/srs/manual";

/** The signed-in user must own the profile named in the body. */
async function authorize(req: Request) {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  const body = (await req.json().catch(() => null)) as { profileId?: unknown; cardId?: unknown } | null;
  if (typeof body?.profileId !== "string") return { error: NextResponse.json({ error: "invalid" }, { status: 400 }) };
  const owns = await prisma.profile.findFirst({ where: { id: body.profileId, userId: session.user.id }, select: { id: true } });
  if (!owns) return { error: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  return { profileId: owns.id, body };
}

export async function POST(req: Request) {
  const a = await authorize(req);
  if (a.error) return a.error;
  const r = await addManualCard(a.profileId, a.body);
  return r.ok ? NextResponse.json(r.data, { status: 201 }) : NextResponse.json({ error: r.error }, { status: r.error === "invalid" ? 400 : 409 });
}

export async function DELETE(req: Request) {
  const a = await authorize(req);
  if (a.error) return a.error;
  const r = await deleteManualCard(a.profileId, typeof a.body.cardId === "string" ? a.body.cardId : "");
  return r.ok ? new Response(null, { status: 204 }) : NextResponse.json({ error: r.error }, { status: 404 });
}
