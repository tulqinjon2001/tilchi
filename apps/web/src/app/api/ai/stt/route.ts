import { NextResponse } from "next/server";
import { hear } from "@/server/ai/hear";
import { withLimit } from "@/server/ai/limit";
import { apiError, ownProfile } from "@/server/ai/own-profile";
import { MAX_AUDIO_BYTES } from "@/server/speech/check";

const STATUS: Record<string, number> = { invalid: 400, not_configured: 503, stt_failed: 502 };

export async function POST(req: Request) {
  // Refuse oversized uploads before reading them.
  const length = Number(req.headers.get("content-length"));
  if (!length || length > MAX_AUDIO_BYTES + 10_000) return apiError("invalid", 413);
  const form = await req.formData().catch(() => null);
  const profile = await ownProfile(form?.get("profileId"));
  if (profile instanceof Response) return profile;
  const audio = form?.get("audio");
  if (!(audio instanceof Blob)) return apiError("invalid", 400);
  return withLimit(profile.userId, "voice", async () => {
    const r = await hear(String(form?.get("lang") ?? ""), audio);
    return r.ok ? NextResponse.json(r.data) : apiError(r.error, STATUS[r.error] ?? 500);
  });
}
