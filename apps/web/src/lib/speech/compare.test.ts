import { describe, expect, it } from "vitest";
import { compareSpeech } from "./compare";

const bad = (r: ReturnType<typeof compareSpeech>) => r.words.filter((w) => !w.ok).map((w) => w.text);

describe("comparing speech with the target", () => {
  it("ignores case, punctuation, apostrophe shapes and ё", () => {
    expect(compareSpeech("Hello! I’m Ali.", "hello i'm ali").score).toBe(1);
    expect(compareSpeech("Всё хорошо, спасибо.", "все хорошо спасибо").passed).toBe(true);
  });

  it("marks the word that was wrong or left out, not the ones after it", () => {
    expect(bad(compareSpeech("My name is Ali", "my name Ali"))).toEqual(["is"]);
    const r = compareSpeech("I am a student", "I am a teacher");
    expect(bad(r)).toEqual(["student"]);
    expect(r.passed).toBe(false);
  });

  it("treats a hyphenated word as right only when all of it was said", () => {
    expect(bad(compareSpeech("an ice-cream", "an ice cream"))).toEqual([]);
    expect(bad(compareSpeech("an ice-cream", "an ice"))).toEqual(["ice-cream"]);
  });

  it("charges for extra words and scores silence as zero", () => {
    expect(compareSpeech("Good morning", "good morning and some more talking").passed).toBe(false);
    const silent = compareSpeech("Good morning", "");
    expect(silent.score).toBe(0);
    expect(bad(silent)).toEqual(["Good", "morning"]);
  });
});
