"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { SpeechResult } from "@/lib/speech/compare";
import type { Where } from "./graded";

const MAX_SECONDS = 30;
type Phase = "idle" | "starting" | "recording" | "checking";
type Problem = "noMic" | "unsupported" | "offline" | "limit" | "failed";

/**
 * Record, play back, and have the server compare it with the target sentence. Recording and
 * playback work offline; the check needs the network (speech recognition runs on the server).
 */
export function SpeakCheck({ profileId, enrollmentId, lessonId, stepId, lang }: Omit<Where, "db"> & { lang: string }) {
  const t = useTranslations("speak");
  const [phase, setPhase] = useState<Phase>("idle");
  const [problem, setProblem] = useState<Problem | null>(null);
  const [result, setResult] = useState<SpeechResult | null>(null);
  const [mine, setMine] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const gone = useRef(false);

  // Leaving the step releases the microphone and sends nothing.
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, []);
  useEffect(() => () => { if (mine) URL.revokeObjectURL(mine); }, [mine]);

  async function start() {
    setProblem(null);
    setResult(null);
    if (!navigator.mediaDevices || typeof MediaRecorder === "undefined") return setProblem("unsupported");
    setPhase("starting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setPhase("idle");
      return setProblem("noMic");
    }
    const release = () => stream.getTracks().forEach((track) => track.stop());
    if (gone.current) return release();

    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream, { audioBitsPerSecond: 64_000 });
    recorder.current = rec;
    const timer = setTimeout(() => rec.state === "recording" && rec.stop(), MAX_SECONDS * 1000);
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      clearTimeout(timer);
      release();
      if (gone.current) return;
      const audio = new Blob(chunks, { type: rec.mimeType });
      setMine(URL.createObjectURL(audio));
      void check(audio);
    };
    rec.start();
    setPhase("recording");
  }

  async function check(audio: Blob) {
    if (!navigator.onLine) {
      setPhase("idle");
      return setProblem("offline");
    }
    setPhase("checking");
    const form = new FormData();
    for (const [k, v] of Object.entries({ profileId, enrollmentId, lessonId, stepId })) form.set(k, v);
    form.set("audio", audio, "speech");
    try {
      const res = await fetch("/api/speech", { method: "POST", body: form });
      if (res.ok) setResult((await res.json()) as SpeechResult);
      else setProblem(res.status === 429 ? "limit" : "failed");
    } catch {
      setProblem("offline");
    }
    setPhase("idle");
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {phase === "recording" ? (
          <button type="button" className="btn btn-primary" onClick={() => recorder.current?.stop()}>
            <span aria-hidden="true" className="size-3 animate-pulse rounded-sm bg-current" />
            {t("stop")}
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => void start()} disabled={phase !== "idle"}>
            {phase === "checking" ? t("checking") : result || mine ? t("again") : t("record")}
          </button>
        )}
        {phase === "recording" && <span role="status" className="text-sm font-semibold text-fg-muted">{t("listening", { n: MAX_SECONDS })}</span>}
      </div>

      {mine && phase !== "recording" && (
        <div className="space-y-1">
          <p className="text-sm font-semibold text-fg-muted">{t("yourRecording")}</p>
          <audio controls src={mine} className="w-full" />
        </div>
      )}

      {problem && <p role="alert" className="text-sm font-semibold text-danger">{t(`error_${problem}`)}</p>}

      {result && (
        <div role="status" className={`space-y-2 rounded-card p-4 ${result.passed ? "bg-success-soft text-success-soft-fg" : "bg-danger-soft text-danger-soft-fg"}`}>
          <p className="font-extrabold">{result.passed ? t("passed") : t("tryAgain")} {t("score", { pct: Math.round(result.score * 100) })}</p>
          <p lang={lang} className="text-lesson">
            {result.words.map((w, i) => (
              <span key={i}>
                {w.ok ? w.text : <mark className="bg-transparent text-inherit underline decoration-wavy decoration-2 underline-offset-4">{w.text}</mark>}{" "}
              </span>
            ))}
          </p>
          <p className="text-sm">{t("heard")} <span lang={lang}>{result.heard || "—"}</span></p>
        </div>
      )}

      <p className="text-xs text-fg-subtle">{t("privacy")}</p>
    </div>
  );
}
