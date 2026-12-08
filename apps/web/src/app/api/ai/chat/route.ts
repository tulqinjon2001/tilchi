import { NextResponse } from "next/server";
import { prisma } from "@tilchi/db";
import { getSession } from "@/server/auth/session";
import { chatHistory, chatTurn } from "@/server/ai/chat";
import { AiNotConfigured, getChatLlm, type ChatLlm } from "@/server/ai/llm";

const error = (code: string, status: number) => NextResponse.json({ error: code }, { status });

/** The profile id, if the signed-in user owns it. */
async function ownProfile(profileId: unknown): Promise<{ id: string } | Response> {
  const session = await getSession();
  if (!session) return error("unauthorized", 401);
  if (typeof profileId !== "string") return error("invalid", 400);
  const owns = await prisma.profile.findFirst({ where: { id: profileId, userId: session.user.id }, select: { id: true } });
  return owns ?? error("forbidden", 403);
}

export async function GET(req: Request) {
  const query = Object.fromEntries(new URL(req.url).searchParams);
  const profile = await ownProfile(query.profileId);
  if (profile instanceof Response) return profile;
  const r = await chatHistory(profile.id, query);
  return r.ok ? NextResponse.json({ messages: r.data }) : error(r.error, r.error === "invalid" ? 400 : 403);
}

/** Streams the reply as plain text. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const profile = await ownProfile(body?.profileId);
  if (profile instanceof Response) return profile;

  let llm: ChatLlm;
  try {
    llm = getChatLlm();
  } catch (e) {
    if (e instanceof AiNotConfigured) return error("not_configured", 503);
    throw e;
  }
  const r = await chatTurn(profile.id, body, llm);
  if (!r.ok) return error(r.error, r.error === "invalid" ? 400 : 403);

  // Wait for the first piece, so a model failure is an error status and not an empty reply.
  const reply = r.data;
  let first: IteratorResult<string>;
  try {
    first = await reply.next();
  } catch (e) {
    console.error("assistant failed:", e instanceof Error ? e.message : e);
    return error("ai_failed", 502);
  }
  if (first.done) return error("ai_failed", 502);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start: (c) => c.enqueue(encoder.encode(first.value)),
    async pull(c) {
      const next = await reply.next();
      if (next.done) c.close();
      else c.enqueue(encoder.encode(next.value));
    },
    async cancel() {
      await reply.return(undefined);
    },
  });
  return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}
