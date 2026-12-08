import { NextResponse } from "next/server";
import { limited } from "@/server/ai/limit";
import { AiNotConfigured, getLlm, type Llm } from "@/server/ai/llm";
import { weakTopics } from "@/server/ai/mistakes";
import { ownProfile } from "@/server/ai/own-profile";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const profile = await ownProfile(q.get("profileId"));
  if (profile instanceof Response) return profile;
  let llm: Llm | null = null;
  try {
    llm = limited(getLlm(), profile.userId, "tagging");
  } catch (e) {
    if (!(e instanceof AiNotConfigured)) throw e;
  }
  return NextResponse.json({ topics: await weakTopics(profile.id, q.get("lang") ?? "", llm) });
}
