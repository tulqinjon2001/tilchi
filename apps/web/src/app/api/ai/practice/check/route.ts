import { NextResponse } from "next/server";
import { apiError, ownProfile } from "@/server/ai/own-profile";
import { checkPractice } from "@/server/ai/practice";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const profile = await ownProfile(body?.profileId);
  if (profile instanceof Response) return profile;
  const r = await checkPractice(profile.id, body);
  return r.ok ? NextResponse.json(r.data) : apiError(r.error, r.error === "invalid" ? 400 : 403);
}
