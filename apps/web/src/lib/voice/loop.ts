export type Phase = "listening" | "hearing" | "transcribing" | "thinking" | "speaking";
export type EndReason = "stopped" | "quiet" | "sttFailed" | "chatFailed" | "limit";

/** Turns with nothing to send before the mode switches itself off, so the microphone is not left open. */
const QUIET_TURNS = 3;

export type Turns = {
  listen(signal: AbortSignal, onSpeech: () => void): Promise<Blob | null>;
  transcribe(audio: Blob): Promise<string>;
  /** The model's reply, or null if it could not be had. */
  send(text: string): Promise<string | null>;
  speak(reply: string, signal: AbortSignal): Promise<void>;
};

/** Listen, answer, read the answer aloud, listen again — until stopped. */
export async function runHandsFree(turns: Turns, signal: AbortSignal, onPhase: (p: Phase) => void): Promise<EndReason> {
  let quiet = 0;
  while (!signal.aborted) {
    onPhase("listening");
    const audio = await turns.listen(signal, () => onPhase("hearing"));
    if (signal.aborted) break;
    let text = "";
    if (audio) {
      onPhase("transcribing");
      try {
        text = await turns.transcribe(audio);
      } catch (e) {
        if (signal.aborted) return "stopped";
        return e instanceof Error && e.message === "limit" ? "limit" : "sttFailed";
      }
      if (signal.aborted) break;
    }
    if (!text) {
      if (++quiet >= QUIET_TURNS) return "quiet";
      continue;
    }
    quiet = 0;
    onPhase("thinking");
    const reply = await turns.send(text);
    if (signal.aborted) break;
    if (reply === null) return "chatFailed";
    onPhase("speaking");
    await turns.speak(reply, signal);
  }
  return "stopped";
}
