import type { LessonContext } from "@/server/ai/context";

const word = (lemma: string, translation: string) => ({ lemma, pos: null, translation, example: null });

const LESSONS = {
  en: {
    name: "Ingliz tili", title: "My family",
    words: [word("mother", "ona"), word("father", "ota"), word("brother", "aka, uka"), word("sister", "opa, singil"), word("have", "ega bo'lmoq")],
    text: "I have a big family. This is my mother. She is a doctor. I have one brother and two sisters.",
    grammar: "have / has: I have, she has. Ko'plikda -s qo'shiladi: one sister, two sisters.",
  },
  ru: {
    name: "Rus tili", title: "Семья",
    words: [word("мама", "ona"), word("папа", "ota"), word("брат", "aka, uka"), word("сестра", "opa, singil"), word("дом", "uy")],
    text: "Это моя семья. Это мой папа, а это моя мама. У меня есть брат и сестра.",
    grammar: "Мой — erkak rodi, моя — ayol rodi. Borligini bildirish: у меня есть.",
  },
} as const;

/** A small published lesson, shaped like the real context the app builds. */
export function lesson(code: keyof typeof LESSONS): LessonContext {
  const l = LESSONS[code];
  return {
    lessonId: code, title: l.title, editable: false, book: "Sinov kitobi", language: { code, name: l.name },
    words: [...l.words],
    steps: [{ type: "material", text: l.text, open: l.text }],
    guide: { goals: l.title, grammarNotes: l.grammar, commonMistakes: [], answerKeys: [], scopeLimits: `Faqat shu darsdagi so'zlar. ${l.grammar}` },
  };
}
