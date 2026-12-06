import { NextResponse } from "next/server";
import { prisma } from "@tilchi/db";
import { getSession } from "@/server/auth/session";
import { canReadEdition, loadEditionContent } from "@/server/catalog/content";

/** Offline package of an edition for one profile. Conditional: send If-None-Match to learn cheaply whether it changed. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const profileId = new URL(req.url).searchParams.get("profileId") ?? "";
  const owns = await prisma.profile.findFirst({ where: { id: profileId, userId: session.user.id }, select: { id: true } });
  if (!owns) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!(await canReadEdition(profileId, id))) return NextResponse.json({ error: "not_enrolled" }, { status: 404 });

  const content = await loadEditionContent(id);
  if (!content) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const etag = `"${content.etag}"`;
  const headers = { etag, "cache-control": "private, no-cache" };
  if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
  return NextResponse.json(content, { headers });
}
