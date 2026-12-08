import { NextResponse } from "next/server";
import { withLimit } from "@/server/ai/limit";
import { AiNotConfigured, getLlm, type Llm } from "@/server/ai/llm";
import { apiError, ownProfile } from "@/server/ai/own-profile";
import { suggestWords } from "@/server/ai/words";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const profile = await ownProfile(body?.profileId);
  if (profile instanceof Response) return profile;
  let llm: Llm;
  try {
    llm = getLlm();
  } catch (e) {
    if (e instanceof AiNotConfigured) return apiError("not_configured", 503);
    throw e;
  }
  return withLimit(profile.userId, "message", async () => {
    const r = await suggestWords(profile.id, body, llm);
    return r.ok ? NextResponse.json({ words: r.data }) : apiError(r.error, r.error === "invalid" ? 400 : 502);
  });
}
