import { it } from "vitest";
import { tagged, tagLine, TOPICS } from "@/server/ai/mistakes";
import { TAGGER_SYSTEM, tagPrompt, WORDS_SYSTEM } from "@/server/ai/prompts";
import { picked } from "@/server/ai/words";
import { object, score, type Case } from "./harness";

/** [task, right answer, learner's answer, acceptable topics] */
type Mistake = [string, string, string, string[]];

const MISTAKES: Record<"en" | "ru", Mistake[]> = {
  en: [
    ["She ___ tea every morning.", "drinks", "drink", ["present_simple"]],
    ["I have ___ apple.", "an", "a", ["articles"]],
    ["I ___ a student.", "am", "is", ["to_be"]],
    ["Gap tuzing: Siz choy yoqtirasizmi?", "Do you like tea", "You like do tea", ["questions", "word_order"]],
    ["Yesterday I ___ (go) home.", "went", "goed", ["past_simple"]],
    ["One child, two ___.", "children", "childs", ["plurals"]],
    ["The book is ___ the table.", "on", "in", ["prepositions"]],
    ["Tarjima qiling: mening kitobim", "my book", "me book", ["possessives", "pronouns"]],
  ],
  ru: [
    ["Я читаю ___ (книга).", "книгу", "книга", ["case_accusative"]],
    ["Вчера она ___ (читать).", "читала", "читает", ["verb_past"]],
    ["___ дом (мой / моя)", "мой", "моя", ["noun_gender", "pronouns", "adjective_agreement"]],
    ["Я ___ (жить) в Ташкенте.", "живу", "жить", ["verb_present"]],
    ["У меня нет ___ (брат).", "брата", "брат", ["case_genitive"]],
    ["Я живу в ___ (Москва).", "Москве", "Москва", ["case_prepositional"]],
    ["Пять ___ (стол).", "столов", "стола", ["numbers", "case_genitive", "plurals"]],
  ],
};

it("mistake topics", async () => {
  const cases: Case[] = [];
  for (const code of ["en", "ru"] as const) {
    const list = MISTAKES[code];
    const { results } = await object({
      system: TAGGER_SYSTEM,
      prompt: tagPrompt(TOPICS[code]!, list.map(([task, right, said]) => tagLine(task, right, said))),
      schema: tagged,
    });
    list.forEach(([task, , said, accept], i) => {
      const tags = results.find((r) => r.n === i + 1)?.tags ?? [];
      cases.push({ name: `${code}: ${task} → ${said}`, failures: tags.some((t) => accept.includes(t)) ? [] : [`teg: ${tags.join(", ") || "yo'q"}`] });
    });
  }
  score("Xato mavzusi", cases, 0.8);
});

it("word picking", async () => {
  const texts: [string, string, RegExp[]][] = [
    ["English", "My sister has a small garden. She grows apples there.", [/sister/i, /garden/i, /apple/i, /grow/i]],
    ["Russian", "Моя сестра любит читать книги в саду.", [/сестр/i, /чита/i, /книг/i, /сад/i]],
  ];
  const cases: Case[] = [];
  for (const [language, text, expected] of texts) {
    const { words } = await object({ system: WORDS_SYSTEM, prompt: `Til: ${language}\n\nMatn:\n${text}`, schema: picked });
    const failures: string[] = [];
    if (expected.filter((e) => words.some((w) => e.test(w.word))).length < 3) failures.push("asosiy so'zlar tanlanmagan");
    if (words.some((w) => /[а-яё]/i.test(w.translation))) failures.push("tarjima o'zbek lotinida emas");
    if (words.some((w) => /^(grows|apples|likes|books|любит|книги|саду)$/i.test(w.word))) failures.push("lug'at shaklida emas");
    cases.push({ name: language, failures, said: words.map((w) => `${w.word} = ${w.translation}`).join(", ") });
  }
  score("So'z tanlash", cases, 1);
});
