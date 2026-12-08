"use client";
import { useEffect, useRef, useState } from "react";

export const MAX_RECORD_SECONDS = 30;
export type RecordProblem = "noMic" | "unsupported";

/** Record from the microphone. `onAudio` gets the recording when it stops, unless the screen was left. */
export function useRecorder(onAudio: (audio: Blob) => void) {
  const [state, setState] = useState<"idle" | "starting" | "recording">("idle");
  const recorder = useRef<MediaRecorder | null>(null);
  const gone = useRef(false);
  const done = useRef(onAudio);
  done.current = onAudio;

  // Leaving releases the microphone and sends nothing.
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, []);

  async function start(): Promise<RecordProblem | null> {
    if (!navigator.mediaDevices || typeof MediaRecorder === "undefined") return "unsupported";
    setState("starting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setState("idle");
      return "noMic";
    }
    const release = () => stream.getTracks().forEach((track) => track.stop());
    if (gone.current) {
      release();
      return null;
    }

    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream, { audioBitsPerSecond: 64_000 });
    recorder.current = rec;
    const timer = setTimeout(() => rec.state === "recording" && rec.stop(), MAX_RECORD_SECONDS * 1000);
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      clearTimeout(timer);
      release();
      if (gone.current) return;
      setState("idle");
      done.current(new Blob(chunks, { type: rec.mimeType }));
    };
    rec.start();
    setState("recording");
    return null;
  }

  return { state, start, stop: () => recorder.current?.stop() };
}
