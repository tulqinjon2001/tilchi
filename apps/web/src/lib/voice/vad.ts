/**
 * "Has the learner finished speaking?" from loudness alone. Feed it the microphone level (RMS, 0–1)
 * every few tens of milliseconds. The noise floor follows the quietest recent level, so a humming
 * fan stops counting as speech after a few seconds.
 */
export type VadState = "waiting" | "speaking" | "done" | "silent";

const MIN_LEVEL = 0.015;
const OVER_FLOOR = 3;
const FLOOR_RISE_MS = 10_000;

export function createVad({ silenceMs = 3000, waitMs = 10_000, maxMs = 30_000, minSpeechMs = 250 } = {}) {
  let start: number | null = null;
  let last = 0;
  let floor = 0;
  let voiced = 0;
  let lastVoice = 0;

  /** "done": speech followed by enough quiet (or too long). "silent": nobody spoke. */
  return function push(level: number, now: number): VadState {
    if (start === null) {
      start = last = now;
      floor = Math.min(level, 0.02);
    }
    const step = now - last;
    last = now;
    floor = level < floor ? level : floor + (level - floor) * Math.min(1, step / FLOOR_RISE_MS);
    if (level > Math.max(MIN_LEVEL, floor * OVER_FLOOR)) {
      voiced += step;
      lastVoice = now;
    }
    const heard = voiced >= minSpeechMs; // a click or a cough is too short to count
    if (heard) return now - lastVoice >= silenceMs || now - start >= maxMs ? "done" : "speaking";
    return now - start >= waitMs ? "silent" : "waiting";
  };
}
