const VOICE: Record<string, string> = { en: "en-US", ru: "ru-RU" };

/** Browser text-to-speech in the learning language. */
export function speakText(text: string, languageCode: string) {
  if (typeof speechSynthesis === "undefined") return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = VOICE[languageCode] ?? languageCode;
  u.rate = 0.9;
  speechSynthesis.speak(u);
}

/** Recorded pronunciation when there is one (and it plays), else the browser voice. */
export function pronounce(audioUrl: string | null | undefined, text: string, languageCode: string) {
  if (!audioUrl) return speakText(text, languageCode);
  new Audio(audioUrl).play().catch(() => speakText(text, languageCode));
}
