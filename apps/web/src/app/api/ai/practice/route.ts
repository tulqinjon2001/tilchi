import { NextResponse } from "next/server";
import { withLimit } from "@/server/ai/limit";
import { AiNotConfigured, getLlm, type Llm } from "@/server/ai/llm";
import { apiError, ownProfile } from "@/server/ai/own-profile";
import { newPractice } from "@/server/ai/practice";

const STATUS: Record<string, number> = { invalid: 400, not_allowed: 403, ai_failed: 502 };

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
  return withLimit(profile.userId, "practice", async () => {
    const r = await newPractice(profile.id, body, llm);
    return r.ok ? NextResponse.json(r.data) : apiError(r.error, STATUS[r.error] ?? 500);
  });
}
