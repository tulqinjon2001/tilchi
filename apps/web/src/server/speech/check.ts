import { randomUUID } from "node:crypto";
import { prisma } from "@tilchi/db";
import { speakPayload } from "@tilchi/content-schema";
import { z } from "zod";
import { dayBounds, dayOf } from "@/lib/day";
import { compareSpeech, type SpeechResult } from "@/lib/speech/compare";
import { fail, ok, parseInput, type Result } from "../admin/result";
import { audioExtension, SttNotConfigured, whisper, type Transcribe } from "./stt";

export const MAX_AUDIO_BYTES = 2_000_000;
/** Each check uses the provider's paid or rate-limited quota, so one account gets this many per learning day. */
export const DAILY_LIMIT = 100;

const ids = z.object({ enrollmentId: z.string().max(64), lessonId: z.string().max(64), stepId: z.string().max(64) });

export type SpeechError = "invalid" | "not_allowed" | "limit" | "not_configured" | "stt_failed";

/**
 * Transcribe a recording and compare it with the step's own sentence (read here, never taken from
 * the client). The recording is not stored; the transcript and score are logged as an attempt.
 */
export async function checkSpeech(
  profileId: string,
  input: unknown,
  audio: Blob,
  transcribe: Transcribe = whisper,
  now = new Date(),
): Promise<Result<SpeechResult>> {
  const parsed = parseInput(ids, input);
  if (!parsed.ok || !audio.size || audio.size > MAX_AUDIO_BYTES || !audioExtension(audio.type)) return fail("invalid");
  const { enrollmentId, lessonId, stepId } = parsed.data;

  const progress = await prisma.lessonProgress.findFirst({
    where: { enrollmentId, lessonId, unlockedAt: { not: null }, enrollment: { profileId } },
    select: { enrollment: { select: { profile: { select: { userId: true } }, edition: { select: { book: { select: { languageCode: true } } } } } } },
  });
  const step = progress && (await prisma.lessonStep.findFirst({ where: { id: stepId, lessonId, type: "speak" }, select: { payload: true } }));
  if (!progress || !step) return fail("not_allowed");
  const payload = speakPayload.safeParse(step.payload);
  if (!payload.success) return fail("not_allowed");

  // Take a place in today's quota before paying for the call, so parallel requests cannot overrun it.
  const id = randomUUID();
  await prisma.attemptLog.create({
    data: { id, enrollmentId, lessonId, stepId, answer: { kind: "speech" }, mistakeTags: [], createdAt: now },
  });
  const { from, to } = dayBounds(dayOf(now));
  const used = await prisma.attemptLog.count({
    where: {
      createdAt: { gte: from, lt: to },
      answer: { path: ["kind"], equals: "speech" },
      enrollment: { profile: { userId: progress.enrollment.profile.userId } },
    },
  });
  const release = () => prisma.attemptLog.delete({ where: { id } });
  if (used > DAILY_LIMIT) {
    await release();
    return fail("limit");
  }

  let heard: string;
  try {
    heard = await transcribe(audio, progress.enrollment.edition.book.languageCode);
  } catch (e) {
    await release();
    if (e instanceof SttNotConfigured) return fail("not_configured");
    console.error(e instanceof Error ? e.message : "transcription failed");
    return fail("stt_failed");
  }

  const result = compareSpeech(payload.data.targetText, heard);
  await prisma.attemptLog.update({
    where: { id },
    data: { answer: { kind: "speech", heard: result.heard.slice(0, 1000), score: result.score }, isCorrect: result.passed },
  });
  return ok(result);
}
