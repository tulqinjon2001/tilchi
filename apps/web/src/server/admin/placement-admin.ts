import { prisma, type Prisma } from "@tilchi/db";
import {
  choiceItemPrivate, dictationItemPrivate, fillItemPrivate, matchItemPrivate, orderItemPrivate, translateItemPrivate,
} from "@tilchi/content-schema";
import { z } from "zod";
import { PLACEMENT_LEVELS } from "@/lib/placement";
import { fail, guarded, ok, parseInput, type Result } from "./result";

const SCHEMAS = {
  choice: choiceItemPrivate, fill: fillItemPrivate, order: orderItemPrivate,
  match: matchItemPrivate, translate: translateItemPrivate, dictation: dictationItemPrivate,
};

const form = z.object({
  languageCode: z.string().min(1).max(20),
  level: z.enum(PLACEMENT_LEVELS),
  skill: z.enum(["grammar", "vocab", "listening"]),
  payload: z.string().min(1).max(10_000),
});

/** The textarea holds one item as JSON; validate it against its own kind for a readable error. */
export function parseQuestionItem(text: string): Result<Prisma.InputJsonValue> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail("Savol JSON formatida emas");
  }
  const kind = (raw as { kind?: unknown } | null)?.kind;
  if (typeof kind !== "string" || !(kind in SCHEMAS)) return fail(`kind quyidagilardan biri bo‘lsin: ${Object.keys(SCHEMAS).join(", ")}`);
  const item = parseInput(SCHEMAS[kind as keyof typeof SCHEMAS], raw);
  if (!item.ok) return item;
  const data = item.data;
  if (data.kind === "choice" && data.answer.some((i) => i >= data.options.length)) return fail("answer: bunday variant yo‘q");
  return ok(data as Prisma.InputJsonValue);
}

/** Create when `id` is null, otherwise replace that question. */
export async function savePlacementQuestion(id: string | null, input: unknown): Promise<Result<{ id: string }>> {
  const parsed = parseInput(form, input);
  if (!parsed.ok) return parsed;
  const item = parseQuestionItem(parsed.data.payload);
  if (!item.ok) return item;
  const data = { ...parsed.data, payload: item.data };
  return guarded(async () => {
    const row = id
      ? await prisma.placementQuestion.update({ where: { id }, data, select: { id: true } })
      : await prisma.placementQuestion.create({ data, select: { id: true } });
    return ok(row);
  }, { fk: "Bunday til yo‘q" });
}

export async function deletePlacementQuestion(id: string): Promise<Result<null>> {
  return guarded(async () => {
    await prisma.placementQuestion.delete({ where: { id } });
    return ok(null);
  });
}
