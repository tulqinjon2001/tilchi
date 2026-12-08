import { fail, ok, type Result } from "../admin/result";
import { MAX_AUDIO_BYTES } from "../speech/check";
import { audioExtension, SttNotConfigured, whisper, type Transcribe } from "../speech/stt";

const LANGUAGES = ["en", "ru"];

/** What the learner said, as text. The recording is not stored, and neither is the transcript until they send it. */
export async function hear(languageCode: string, audio: Blob, transcribe: Transcribe = whisper): Promise<Result<{ text: string }>> {
  if (!LANGUAGES.includes(languageCode) || !audio.size || audio.size > MAX_AUDIO_BYTES || !audioExtension(audio.type)) return fail("invalid");
  try {
    return ok({ text: (await transcribe(audio, languageCode)).trim().slice(0, 1000) });
  } catch (e) {
    if (e instanceof SttNotConfigured) return fail("not_configured");
    console.error(e instanceof Error ? e.message : "transcription failed");
    return fail("stt_failed");
  }
}
