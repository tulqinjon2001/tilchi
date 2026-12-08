import { NextResponse } from "next/server";
import { prisma } from "@tilchi/db";
import { getSession } from "@/server/auth/session";
import { hasConsent } from "@/server/consent";
import { checkSpeech, MAX_AUDIO_BYTES, type SpeechError } from "@/server/speech/check";

const STATUS: Record<SpeechError, number> = { invalid: 400, not_allowed: 403, limit: 429, not_configured: 503, stt_failed: 502 };
const error = (code: string, status: number) => NextResponse.json({ error: code }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return error("unauthorized", 401);
  if (!(await hasConsent(session.user.id))) return error("consent", 403); // the voice goes to an outside service
  // Refuse oversized uploads before reading them.
  const length = Number(req.headers.get("content-length"));
  if (!length || length > MAX_AUDIO_BYTES + 10_000) return error("invalid", 413);
  const form = await req.formData().catch(() => null);
  const audio = form?.get("audio");
  const profileId = form?.get("profileId");
  if (!form || !(audio instanceof Blob) || typeof profileId !== "string") return error("invalid", 400);
  const owns = await prisma.profile.findFirst({ where: { id: profileId, userId: session.user.id }, select: { id: true } });
  if (!owns) return error("forbidden", 403);

  const r = await checkSpeech(owns.id, Object.fromEntries(form), audio);
  return r.ok ? NextResponse.json(r.data) : error(r.error, STATUS[r.error as SpeechError]);
}
