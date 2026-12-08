import { describe, expect, it, vi } from "vitest";
import { prisma } from "@tilchi/db";
import { checkSpeech, DAILY_LIMIT, MAX_AUDIO_BYTES } from "@/server/speech/check";
import { SttNotConfigured, type Transcribe } from "@/server/speech/stt";
import { makeWorld } from "./fixtures";

const audio = (bytes = 100, type = "audio/webm;codecs=opus") => new Blob([new Uint8Array(bytes)], { type });
const says = (text: string) => vi.fn<Transcribe>(async () => text);

async function world() {
  const w = await makeWorld();
  const speak = async (lessonId: string) =>
    prisma.lessonStep.create({ data: { lessonId, order: 10, type: "speak", payload: { prompt: "Say it", targetText: "Good morning" } } });
  const open = await speak(w.lesson1.id);
  const locked = await speak(w.lesson2.id);
  const at = (lessonId: string, stepId: string) => ({ enrollmentId: w.enrollment.id, lessonId, stepId });
  return { ...w, ids: at(w.lesson1.id, open.id), lockedIds: at(w.lesson2.id, locked.id) };
}

const logged = (stepId: string) => prisma.attemptLog.findMany({ where: { stepId } });

describe("speaking check", () => {
  it("compares with the step's own sentence and logs text and score, not audio", async () => {
    const w = await world();
    const r = await checkSpeech(w.profile.id, { ...w.ids, targetText: "bad" }, audio(), says("good morning."));
    expect(r).toMatchObject({ ok: true, data: { passed: true, score: 1 } });
    const [row] = await logged(w.ids.stepId);
    expect(row!.isCorrect).toBe(true);
    expect(row!.answer).toEqual({ kind: "speech", heard: "good morning.", score: 1 });
  });

  it("never calls the provider for a locked lesson, someone else's, a wrong step or a bad file", async () => {
    const w = await world();
    const stt = says("x");
    expect(await checkSpeech(w.profile.id, w.lockedIds, audio(), stt)).toEqual({ ok: false, error: "not_allowed" });
    expect(await checkSpeech(w.other.id, w.ids, audio(), stt)).toEqual({ ok: false, error: "not_allowed" });
    expect(await checkSpeech(w.profile.id, { ...w.ids, stepId: w.lesson1.steps[0]!.id }, audio(), stt)).toEqual({ ok: false, error: "not_allowed" });
    for (const file of [audio(0), audio(MAX_AUDIO_BYTES + 1), audio(10, "text/plain")]) {
      expect(await checkSpeech(w.profile.id, w.ids, file, stt)).toEqual({ ok: false, error: "invalid" });
    }
    expect(stt).not.toHaveBeenCalled();
  });

  it("stops at the daily limit without paying for the call, and starts again next day", async () => {
    const w = await world();
    const now = new Date("2026-03-01T06:00:00Z");
    await prisma.attemptLog.createMany({
      data: Array.from({ length: DAILY_LIMIT }, () => ({
        id: crypto.randomUUID(), ...w.ids, answer: { kind: "speech" }, mistakeTags: [], createdAt: now,
      })),
    });
    const stt = says("good morning");
    expect(await checkSpeech(w.profile.id, w.ids, audio(), stt, now)).toEqual({ ok: false, error: "limit" });
    expect(stt).not.toHaveBeenCalled();
    expect(await logged(w.ids.stepId)).toHaveLength(DAILY_LIMIT);
    expect((await checkSpeech(w.profile.id, w.ids, audio(), stt, new Date(now.getTime() + 864e5))).ok).toBe(true);
  });

  it("does not count a failed transcription", async () => {
    const w = await world();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = (e: Error): Transcribe => async () => { throw e; };
    expect(await checkSpeech(w.profile.id, w.ids, audio(), failing(new Error("500")))).toEqual({ ok: false, error: "stt_failed" });
    expect(await checkSpeech(w.profile.id, w.ids, audio(), failing(new SttNotConfigured()))).toEqual({ ok: false, error: "not_configured" });
    expect(await logged(w.ids.stepId)).toHaveLength(0);
    vi.restoreAllMocks();
  });
});
