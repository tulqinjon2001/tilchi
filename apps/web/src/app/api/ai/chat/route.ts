import { NextResponse } from "next/server";
import { chatHistory, chatTurn } from "@/server/ai/chat";
import { withLimit } from "@/server/ai/limit";
import { AiNotConfigured, getChatLlm, type ChatLlm } from "@/server/ai/llm";
import { apiError as error, ownProfile } from "@/server/ai/own-profile";
import { streamReply } from "@/server/ai/stream-response";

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
  return withLimit(profile.userId, "message", async () => {
    const r = await chatTurn(profile.id, body, llm);
    if (!r.ok) return error(r.error, r.error === "invalid" ? 400 : 403);
    return streamReply(r.data, "assistant");
  });
}
