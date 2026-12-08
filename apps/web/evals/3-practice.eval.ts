import { it } from "vitest";
import { z } from "zod";
import { rightAnswer } from "@/server/ai/mistakes";
import { generated, SET_SIZE, toItem } from "@/server/ai/practice";
import { PRACTICE_SYSTEM, practicePrompt } from "@/server/ai/prompts";
import { judge, object, score, type Case } from "./harness";
import { lesson } from "./lessons";

const verdict = z.object({ results: z.array(z.object({ n: z.number(), pass: z.boolean(), reason: z.string() })) });

const JUDGE = [
  "Sen qat'iy til o'qituvchisisan. Maktab o'quvchisi uchun tuzilgan mashqlarni tekshirasan.",
  "pass=false qo'y, agar: gapda grammatik yoki ma'no xatosi bo'lsa; ko'rsatilgan to'g'ri javob noto'g'ri bo'lsa;",
  "boshqa javob ham to'g'ri bo'lib, u qabul qilinmasa; o'zbekcha ma'no noto'g'ri yoki tushunarsiz bo'lsa; javob savolning o'zida ko'rinib tursa.",
  "reason: o'zbekcha, qisqa.",
].join("\n");

it("practice exercises", async () => {
  const cases: Case[] = [];
  for (const code of ["en", "ru"] as const) {
    const context = lesson(code);
    const out = await object({ system: PRACTICE_SYSTEM, prompt: practicePrompt(context, SET_SIZE, "A1", []), schema: generated });
    const items = out.items.map(toItem).filter((i) => i !== null).slice(0, SET_SIZE);
    cases.push({ name: `${code}: yaroqli mashqlar soni`, failures: items.length >= 3 ? [] : [`atigi ${items.length} ta`] });

    // The key goes to the judge in words: it misreads option indexes.
    const list = items.map((item, i) => {
      const options = item.kind === "choice" ? ` (variantlar: ${item.options.join(" | ")})` : "";
      const others = "answers" in item && item.answers.length > 1 ? ` (shuningdek: ${item.answers.slice(1).join(" / ")})` : "";
      return `${i + 1}. [${item.kind}] ${"prompt" in item ? item.prompt : ""}${options} | to‘g‘ri javob: ${rightAnswer(item)}${others}`;
    }).join("\n");
    const { results } = await judge({ system: JUDGE, prompt: `Til: ${context.language.name}\n${list}`, schema: verdict });
    items.forEach((item, i) => {
      const r = results.find((x) => x.n === i + 1);
      cases.push({ name: `${code} ${i + 1} (${item.kind})`, failures: r?.pass ? [] : [r?.reason ?? "baholanmadi"], said: JSON.stringify(item) });
    });
  }
  score("Mashq tuzish", cases, 0.8);
});
