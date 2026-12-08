import { prisma } from "@tilchi/db";
import { z } from "zod";
import { fail, ok, parseInput, type Result } from "../admin/result";
import { sameWord } from "../srs/manual";
import type { Llm } from "./llm";
import { WORDS_SYSTEM } from "./prompts";

const MAX_WORDS = 8;
const input = z.object({ lang: z.string().max(20), text: z.string().trim().min(1).max(3000) });
export const picked = z.object({ words: z.array(z.object({ word: z.string(), translation: z.string() })) });

export type SuggestedWord = { word: string; translation: string };

/** Words from a piece of conversation that the learner does not have yet. Adding them is a separate, explicit step. */
export async function suggestWords(profileId: string, raw: unknown, llm: Llm): Promise<Result<SuggestedWord[]>> {
  const p = parseInput(input, raw);
  if (!p.ok) return fail("invalid");
  const { lang, text } = p.data;
  const language = await prisma.language.findFirst({ where: { code: lang, isActive: true }, select: { name: true } });
  if (!language) return fail("invalid");

  let found: SuggestedWord[];
  try {
    found = (await llm.object({ system: WORDS_SYSTEM, prompt: `Til: ${language.name}\n\nMatn:\n${text}`, schema: picked })).words;
  } catch (e) {
    console.error("word picking failed:", e instanceof Error ? e.message : e);
    return fail("ai_failed");
  }
  const cards = await prisma.userCard.findMany({
    where: { learner: { profileId, languageCode: lang } },
    select: { customFront: true, word: { select: { lemma: true } } },
  });
  const seen = new Set(cards.map((c) => sameWord(c.word?.lemma ?? c.customFront ?? "")));
  const out: SuggestedWord[] = [];
  for (const w of found) {
    const word = w.word.trim(), translation = w.translation.trim();
    if (!word || !translation || word.length > 80 || translation.length > 200 || seen.has(sameWord(word))) continue;
    seen.add(sameWord(word));
    out.push({ word, translation });
    if (out.length === MAX_WORDS) break;
  }
  return ok(out);
}
