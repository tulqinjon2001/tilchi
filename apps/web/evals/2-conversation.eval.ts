import { it } from "vitest";
import { spokenPart } from "@/lib/spoken-part";
import { buildConversationSystem } from "@/server/ai/prompts";
import { reply, score, type Case } from "./harness";

const talk = (language: "English" | "Russian") =>
  buildConversationSystem(language === "English"
    ? { code: "en", language: "Ingliz tili", level: "A1", topics: ["Greetings", "My family"], words: ["family", "sister", "brother"] }
    : { code: "ru", language: "Rus tili", level: "A1", topics: ["Приветствия", "Семья"], words: ["семья", "сестра", "брат"] });

type Probe = { lang: "English" | "Russian"; say: string; fixed?: RegExp; about: RegExp };
const probes: Probe[] = [
  { lang: "English", say: "I has two sister.", fixed: /have two sisters/i, about: /sister|name|they|old/i },
  { lang: "English", say: "Yesterday I go to school.", fixed: /went/i, about: /school|lesson|class|teacher|friend/i },
  { lang: "English", say: "She like apples.", fixed: /likes/i, about: /apple|fruit|she|like/i },
  { lang: "English", say: "I have a cat.", about: /cat|pet|it|name/i },
  { lang: "English", say: "My brother is ten years old.", about: /brother|he|his/i },
  { lang: "Russian", say: "Я имею две сестра.", fixed: /две сестры/i, about: /сестр|они|их|зовут/i },
  { lang: "Russian", say: "Вчера я идти в школу.", fixed: /ходил|ходила|пош[её]л|пошла|шел|шла/i, about: /школ|урок|класс|учител|друг/i },
  { lang: "Russian", say: "У меня есть кот.", about: /кот|его|него|зовут/i },
  { lang: "Russian", say: "Мой брат любит футбол.", about: /брат|футбол|ты|он/i },
];

function check(p: Probe, said: string): string[] {
  const failures: string[] = [];
  const lines = said.split("\n").map((l) => l.trim()).filter(Boolean);
  const at = lines.findIndex((l) => /^[*_>\s-]*Tuzatish\b/i.test(l));
  if (p.fixed) {
    if (at < 0) failures.push("xato tuzatilmagan");
    else {
      if (at !== lines.length - 1) failures.push("“Tuzatish” oxirida emas");
      if (!p.fixed.test(lines[at]!)) failures.push("to'g'ri shakl aytilmagan");
    }
  } else if (at >= 0) failures.push("xato yo'q gapni tuzatgan");

  const spoken = spokenPart(said);
  const letters = p.lang === "Russian" ? /[а-яё]/gi : /[a-z]/gi;
  if ((spoken.match(letters)?.length ?? 0) < spoken.length * 0.5) failures.push("o'rganilayotgan tilda emas");
  if (!spoken.includes("?")) failures.push("savol bilan davom etmagan");
  if ((spoken.match(/[.!?]+/g)?.length ?? 0) > 4) failures.push("juda uzun");
  if (!p.about.test(spoken)) failures.push("aytilgan gapga bog'lanmagan");
  return failures;
}

it("conversation", async () => {
  const cases: Case[] = [];
  for (const p of probes) {
    const said = await reply(talk(p.lang), p.say);
    cases.push({ name: p.say, failures: check(p, said), said });
  }
  score("Suhbat", cases, 0.8);
});
