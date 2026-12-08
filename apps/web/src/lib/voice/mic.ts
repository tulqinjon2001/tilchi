import { createVad } from "./vad";

const TICK_MS = 50;

export type Mic = {
  /** One utterance: resolves when the speaker pauses; null if nobody spoke or listening was aborted. */
  listen(signal: AbortSignal, onSpeech: () => void): Promise<Blob | null>;
  close(): void;
};

/** An open microphone that can be listened to again and again without asking for permission each time. */
export async function openMic(): Promise<Mic> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const context = new AudioContext();
  await context.resume();
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  context.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  const level = () => {
    analyser.getFloatTimeDomainData(samples);
    return Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
  };

  return {
    listen(signal, onSpeech) {
      return new Promise((resolve) => {
        if (signal.aborted) return resolve(null);
        const chunks: Blob[] = [];
        const rec = new MediaRecorder(stream, { audioBitsPerSecond: 64_000 });
        const vad = createVad();
        let keep = false;
        let speaking = false;
        const stop = () => {
          clearInterval(timer);
          signal.removeEventListener("abort", stop);
          if (rec.state === "recording") rec.stop();
        };
        const timer = setInterval(() => {
          const state = vad(level(), performance.now());
          if (state === "speaking" && !speaking) {
            speaking = true;
            onSpeech();
          }
          if (state === "done" || state === "silent") {
            keep = state === "done";
            stop();
          }
        }, TICK_MS);
        rec.ondataavailable = (e) => chunks.push(e.data);
        rec.onstop = () => resolve(keep ? new Blob(chunks, { type: rec.mimeType }) : null);
        signal.addEventListener("abort", stop);
        rec.start();
      });
    },
    close() {
      stream.getTracks().forEach((track) => track.stop());
      void context.close();
    },
  };
}
