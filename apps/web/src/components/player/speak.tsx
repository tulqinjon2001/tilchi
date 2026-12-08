"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { SpeechResult } from "@/lib/speech/compare";
import { MAX_RECORD_SECONDS, useRecorder, type RecordProblem } from "@/lib/voice-recorder";
import type { Where } from "./graded";

type Problem = RecordProblem | "offline" | "limit" | "failed";

/**
 * Record, play back, and have the server compare it with the target sentence. Recording and
 * playback work offline; the check needs the network (speech recognition runs on the server).
 */
export function SpeakCheck({ profileId, enrollmentId, lessonId, stepId, lang }: Omit<Where, "db"> & { lang: string }) {
  const t = useTranslations("speak");
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [result, setResult] = useState<SpeechResult | null>(null);
  const [mine, setMine] = useState<string | null>(null);
  const recorder = useRecorder((audio) => {
    setMine(URL.createObjectURL(audio));
    void check(audio);
  });
  const phase = checking ? "checking" : recorder.state;
  useEffect(() => () => { if (mine) URL.revokeObjectURL(mine); }, [mine]);

  async function start() {
    setProblem(null);
    setResult(null);
    setProblem(await recorder.start());
  }

  async function check(audio: Blob) {
    if (!navigator.onLine) return setProblem("offline");
    setChecking(true);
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
    setChecking(false);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {phase === "recording" ? (
          <button type="button" className="btn btn-primary" onClick={recorder.stop}>
            <span aria-hidden="true" className="size-3 animate-pulse rounded-sm bg-current" />
            {t("stop")}
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => void start()} disabled={phase !== "idle"}>
            {phase === "checking" ? t("checking") : result || mine ? t("again") : t("record")}
          </button>
        )}
        {phase === "recording" && <span role="status" className="text-sm font-semibold text-fg-muted">{t("listening", { n: MAX_RECORD_SECONDS })}</span>}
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
