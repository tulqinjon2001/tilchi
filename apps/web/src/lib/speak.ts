const VOICE: Record<string, string> = { en: "en-US", ru: "ru-RU" };

/** False when the device has no voice for this language (its list can be empty until loaded). */
export function hasVoice(languageCode: string): boolean {
  if (typeof speechSynthesis === "undefined") return false;
  const voices = speechSynthesis.getVoices();
  return !voices.length || voices.some((v) => v.lang.toLowerCase().startsWith(languageCode));
}

/**
 * Browser text-to-speech in the learning language. Resolves when it has finished (or was aborted);
 * the timer covers browsers that never report the end. `onWord` gets the position of each word in
 * the text as it is said; voices that do not report words are followed by an estimate.
 */
export function speakText(text: string, languageCode: string, signal?: AbortSignal, onWord?: (at: number) => void): Promise<void> {
  if (typeof speechSynthesis === "undefined") return Promise.resolve();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = VOICE[languageCode] ?? languageCode;
  u.rate = 0.9;
  const guesses: ReturnType<typeof setTimeout>[] = [];
  if (onWord) {
    u.onstart = () => {
      for (const m of text.matchAll(/\S+/g)) guesses.push(setTimeout(() => onWord(m.index), m.index * 75));
    };
    u.onboundary = (e) => {
      guesses.splice(0).forEach(clearTimeout);
      if (e.name === "word") onWord(e.charIndex);
    };
  }
  return new Promise((resolve) => {
    const stop = () => {
      speechSynthesis.cancel();
      done();
    };
    const done = () => {
      clearTimeout(timer);
      guesses.forEach(clearTimeout);
      signal?.removeEventListener("abort", stop);
      resolve();
    };
    const timer = setTimeout(done, 3000 + text.length * 120);
    u.onend = u.onerror = done;
    signal?.addEventListener("abort", stop);
    speechSynthesis.speak(u);
  });
}

/** Recorded pronunciation when there is one (and it plays), else the browser voice. */
export function pronounce(audioUrl: string | null | undefined, text: string, languageCode: string) {
  if (!audioUrl) return void speakText(text, languageCode);
  new Audio(audioUrl).play().catch(() => speakText(text, languageCode));
}
