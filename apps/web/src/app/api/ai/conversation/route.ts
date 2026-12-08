import { NextResponse } from "next/server";
import { conversationHistory, conversationTurn } from "@/server/ai/conversation";
import { withLimit } from "@/server/ai/limit";
import { AiNotConfigured, getChatLlm, type ChatLlm } from "@/server/ai/llm";
import { apiError, ownProfile } from "@/server/ai/own-profile";
import { streamReply } from "@/server/ai/stream-response";

const status = (error: string) => (error === "invalid" ? 400 : 403);

export async function GET(req: Request) {
  const query = Object.fromEntries(new URL(req.url).searchParams);
  const profile = await ownProfile(query.profileId);
  if (profile instanceof Response) return profile;
  const r = await conversationHistory(profile.id, query);
  return r.ok ? NextResponse.json({ messages: r.data }) : apiError(r.error, status(r.error));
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
    if (e instanceof AiNotConfigured) return apiError("not_configured", 503);
    throw e;
  }
  return withLimit(profile.userId, "message", async () => {
    const r = await conversationTurn(profile.id, body, llm);
    return r.ok ? streamReply(r.data, "conversation") : apiError(r.error, status(r.error));
  });
}
