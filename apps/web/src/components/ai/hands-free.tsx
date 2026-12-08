"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { hasVoice, speakText } from "@/lib/speak";
import { spokenPart } from "@/lib/spoken-part";
import { runHandsFree, type EndReason, type Phase } from "@/lib/voice/loop";
import { openMic } from "@/lib/voice/mic";

type Note = Exclude<EndReason, "stopped" | "chatFailed"> | "noMic" | "unsupported";

type Props = {
  lang: string;
  ready: boolean;
  transcribe: (audio: Blob) => Promise<string>;
  send: (text: string) => Promise<string | null>;
  onActive: (active: boolean) => void;
};

/** Talk without touching the screen: a three-second pause sends what was said, and the reply is read aloud. */
export function HandsFree({ lang, ready, transcribe, send, onActive }: Props) {
  const t = useTranslations("conversation");
  const [phase, setPhase] = useState<Phase | "starting" | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [mute, setMute] = useState(false);
  const abort = useRef<AbortController | null>(null);
  // The loop outlives a render, so it must always call the newest functions.
  const latest = useRef({ transcribe, send });
  latest.current = { transcribe, send };

  const stop = () => abort.current?.abort();

  // Leaving the page, or putting it in the background, closes the microphone.
  useEffect(() => {
    const hide = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      stop();
    };
  }, []);

  async function start() {
    setNote(null);
    if (!navigator.mediaDevices || typeof MediaRecorder === "undefined" || typeof AudioContext === "undefined") return setNote("unsupported");
    const run = new AbortController();
    abort.current = run;
    setPhase("starting");
    onActive(true);
    speakText("", lang); // some phones only allow speech that begins with a tap
    setMute(!hasVoice(lang));
    // Keep the screen on while talking, where the browser allows it.
    const lock = await navigator.wakeLock?.request("screen").catch(() => null);
    try {
      const mic = await openMic();
      try {
        const end = await runHandsFree({
          listen: mic.listen,
          transcribe: (audio) => latest.current.transcribe(audio),
          send: (text) => latest.current.send(text),
          speak: (reply, signal) => speakText(spokenPart(reply), lang, signal),
        }, run.signal, setPhase);
        if (end === "quiet" || end === "sttFailed" || end === "limit") setNote(end);
      } finally {
        mic.close();
      }
    } catch {
      setNote("noMic");
    }
    void lock?.release().catch(() => {});
    setPhase(null);
    onActive(false);
  }

  return (
    <div className="space-y-2">
      {phase ? (
        <div className="flex flex-wrap items-center gap-3 rounded-card bg-primary-soft p-3 text-primary-soft-fg">
          <span aria-hidden="true" className={`size-3 shrink-0 rounded-full bg-current ${phase === "hearing" || phase === "speaking" ? "animate-pulse" : "opacity-60"}`} />
          <p role="status" className="min-w-0 flex-1 font-bold">{t(`phase_${phase}`)}</p>
          <button type="button" className="btn btn-secondary" onClick={stop}>{t("handsFreeStop")}</button>
        </div>
      ) : (
        <button type="button" className="btn btn-secondary w-full" disabled={!ready} onClick={() => void start()}>{t("handsFree")}</button>
      )}
      {mute && phase && <p className="text-sm text-fg-muted">{t("noVoice")}</p>}
      {note && <p role="alert" className="text-sm font-semibold text-danger">{t(`handsFree_${note}`)}</p>}
    </div>
  );
}
