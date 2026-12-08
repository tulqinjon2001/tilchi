/** Speech to text. The only place that knows the provider; server-only, the key never leaves it. */
export type Transcribe = (audio: Blob, languageCode: string) => Promise<string>;

export class SttNotConfigured extends Error {}

const EXTENSION: Record<string, string> = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "mp4", "audio/mpeg": "mp3", "audio/wav": "wav" };

/** The provider reads the format from the file name. Null for formats we do not accept. */
export const audioExtension = (type: string): string | null => EXTENSION[type.split(";")[0]!.trim().toLowerCase()] ?? null;

/** Whisper on Groq (an OpenAI-compatible endpoint). The target sentence is deliberately not sent: it would bias what is "heard". */
export const whisper: Transcribe = async (audio, languageCode) => {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new SttNotConfigured();
  const form = new FormData();
  form.set("file", audio, `speech.${audioExtension(audio.type) ?? "webm"}`);
  form.set("model", process.env.STT_MODEL || "whisper-large-v3");
  if (/^[a-z]{2}$/.test(languageCode)) form.set("language", languageCode);
  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    // Only status and code: provider error messages can echo part of the key.
    const error = ((await res.json().catch(() => null)) as { error?: { code?: string; type?: string } } | null)?.error;
    throw new Error(`transcription failed: ${res.status} ${error?.code ?? error?.type ?? ""}`);
  }
  return ((await res.json()) as { text: string }).text;
};
