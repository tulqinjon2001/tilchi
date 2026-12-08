import { prisma } from "@tilchi/db";
import { gradeItem, itemAnswer, itemPrivate, itemToPublic, type ItemPrivate, type ItemPublic } from "@tilchi/content-schema";
import { z } from "zod";
import { MAX_QUESTIONS, nextStep, recommend, type PlacementLevel } from "@/lib/placement";
import { listPublishedBooks } from "../catalog/public";
import { awardAchievements } from "../learning/achievements";
import { learnerFor } from "../learning/activity";
import { fail, ok, parseInput, type Result } from "../admin/result";

const input = z.object({
  languageCode: z.string().min(1).max(20),
  seed: z.string().min(8).max(64),
  /** Everything answered so far, in order. A null answer means "I don't know". */
  answers: z.array(z.object({ questionId: z.string().max(64), answer: itemAnswer.nullable() })).max(MAX_QUESTIONS),
});

export type PlacementReply =
  | { done: false; number: number; question: { id: string; item: ItemPublic } }
  | { done: true; level: PlacementLevel; books: { slug: string; title: string; levelFrom: string; levelTo: string }[] };

/**
 * One turn of the test. The server grades the whole history every time, so answer keys never leave
 * it and the client cannot claim a level. The last turn saves the level on the learner.
 */
export async function placementTurn(profileId: string, body: unknown, now = new Date()): Promise<Result<PlacementReply>> {
  const parsed = parseInput(input, body);
  if (!parsed.ok) return fail("invalid");
  const { languageCode, seed, answers } = parsed.data;

  const language = await prisma.language.findUnique({ where: { code: languageCode }, select: { isActive: true } });
  if (!language) return fail("invalid");

  const rows = await prisma.placementQuestion.findMany({ where: { languageCode } });
  const items = new Map<string, ItemPrivate>();
  const bank = rows.filter((r) => {
    const item = itemPrivate.safeParse(r.payload);
    if (item.success) items.set(r.id, item.data);
    return item.success;
  });
  if (!bank.length) return fail("no_questions");

  const history = answers.map((a) => {
    const item = items.get(a.questionId);
    return { id: a.questionId, correct: !!item && !!a.answer && gradeItem(item, a.answer) };
  });
  const step = nextStep(bank, history, seed);
  if (step.kind === "invalid") return fail("restart");
  if (step.kind === "ask") {
    return ok({ done: false, number: history.length + 1, question: { id: step.id, item: itemToPublic(items.get(step.id)!) } });
  }

  const learnerId = await prisma.$transaction(async (tx) => {
    const id = await learnerFor(tx, profileId, languageCode);
    await tx.languageLearner.update({ where: { id }, data: { level: step.level, placementAt: now } });
    return id;
  });
  await awardAchievements(learnerId);

  const books = recommend(await listPublishedBooks(languageCode), step.level)
    .map(({ slug, title, levelFrom, levelTo }) => ({ slug, title, levelFrom, levelTo }));
  return ok({ done: true, level: step.level, books });
}
