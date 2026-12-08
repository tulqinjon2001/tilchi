import { z } from "zod";
import { prisma } from "@tilchi/db";
import { fail, ok, parseInput, type Result } from "../admin/result";

/**
 * Words a learner adds or removes by hand. Deliberately not part of /api/sync, whose write surface
 * is fixed (attempts, reviews, step position, study time): this is a normal online request.
 */
export const MAX_MANUAL_CARDS = 2000;

const input = z.object({
  languageCode: z.string().min(1).max(20),
  front: z.string().trim().min(1).max(200),
  back: z.string().trim().min(1).max(200),
  /** "ai" marks a word picked from the AI conversation. */
  source: z.enum(["manual", "ai"]).default("manual"),
});

/** Cards the learner added themselves, and so may remove. */
const OWN = ["manual", "ai"];

export const sameWord = (s: string) => s.normalize("NFC").toLocaleLowerCase().replace(/\s+/g, " ").trim();

export async function addManualCard(profileId: string, raw: unknown, now = new Date()): Promise<Result<{ id: string }>> {
  const p = parseInput(input, raw);
  if (!p.ok) return fail("invalid");
  const { languageCode, front, back, source } = p.data;

  const language = await prisma.language.findFirst({ where: { code: languageCode, isActive: true }, select: { code: true } });
  if (!language) return fail("invalid");

  return prisma.$transaction(async (tx) => {
    const learner = await tx.languageLearner.upsert({
      where: { profileId_languageCode: { profileId, languageCode } },
      create: { profileId, languageCode },
      update: {},
    });
    await tx.$queryRaw`SELECT id FROM "LanguageLearner" WHERE id = ${learner.id} FOR UPDATE`;
    const cards = await tx.userCard.findMany({
      where: { learnerId: learner.id },
      select: { customFront: true, source: true, word: { select: { lemma: true } } },
    });
    if (cards.some((c) => sameWord(c.word?.lemma ?? c.customFront ?? "") === sameWord(front))) return fail("duplicate");
    if (cards.filter((c) => OWN.includes(c.source)).length >= MAX_MANUAL_CARDS) return fail("limit");
    const card = await tx.userCard.create({
      data: { learnerId: learner.id, customFront: front, customBack: back, source, due: now },
      select: { id: true },
    });
    return ok({ id: card.id });
  });
}

/** Only words the learner added; lesson words stay. */
export async function deleteManualCard(profileId: string, cardId: string): Promise<Result> {
  const r = await prisma.userCard.deleteMany({ where: { id: cardId, source: { in: OWN }, learner: { profileId } } });
  return r.count ? ok(undefined) : fail("not_found");
}
