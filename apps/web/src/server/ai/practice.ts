import { prisma } from "@tilchi/db";
import { gradeItem, itemAnswer, itemPrivate, itemToPublic, type ItemPrivate, type ItemPublic } from "@tilchi/content-schema";
import { z } from "zod";
import { fail, ok, parseInput, type Result } from "../admin/result";
import { chatTarget, unlockedLesson } from "./chat";
import { loadLessonContext } from "./context";
import type { Llm } from "./llm";
import { recentMistakes } from "./mistakes";
import { PRACTICE_SYSTEM, practicePrompt } from "./prompts";

const MODE = "teacher";
export const SET_SIZE = 5;

/** Flat on purpose: models fill one simple shape far more reliably than a union of item kinds. */
const generated = z.object({
  items: z.array(z.object({
    kind: z.enum(["choice", "fill", "translate", "order"]),
    prompt: z.string(),
    options: z.array(z.string()).optional(),
    answers: z.array(z.string()),
  })),
});
type Generated = z.infer<typeof generated>["items"][number];

function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** True when the prompt already spells out an answer. Very short words repeat naturally, so they pass. */
function givesAway(prompt: string, answers: string[]): boolean {
  const words = (s: string) => ` ${s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(" ")} `;
  const text = words(prompt);
  return answers.some((a) => a.length > 2 && text.includes(words(a)));
}

/** Turn one generated entry into a real item, or drop it when it does not hold together. */
export function toItem(g: Generated): ItemPrivate | null {
  const clean = (list: string[] | undefined) => (list ?? []).map((s) => s.trim()).filter(Boolean);
  const prompt = g.prompt.trim();
  const answers = clean(g.answers);
  if (!prompt || !answers.length) return null;
  let raw: unknown;
  if (g.kind === "choice") {
    const options = [...new Set(clean(g.options))];
    if (options.length < 2 || !options.includes(answers[0]!)) return null;
    const mixed = shuffle(options);
    raw = { kind: "choice", prompt, options: mixed, answer: [mixed.indexOf(answers[0]!)] };
  } else if (g.kind === "fill") {
    if (!prompt.includes("___") || givesAway(prompt, answers)) return null;
    raw = { kind: "fill", prompt, answers };
  } else if (g.kind === "translate") {
    if (givesAway(prompt, answers)) return null;
    raw = { kind: "translate", prompt: `Tarjima qiling: ${prompt}`, direction: "uz-target", answers };
  } else {
    const words = answers[0]!.replace(/[.!?,;]/g, "").split(/\s+/).filter(Boolean);
    if (words.length < 3) return null;
    let tokens = shuffle(words);
    if (tokens.join(" ") === words.join(" ")) tokens = [...words.slice(1), words[0]!];
    raw = { kind: "order", prompt: `Gap tuzing: ${prompt}`, tokens, answer: words };
  }
  const item = itemPrivate.safeParse(raw);
  return item.success ? item.data : null;
}

export type PracticeSet = { setId: string; items: ItemPublic[] };

/** Fresh exercises for an unlocked lesson. Practice only: no XP, no effect on progress. */
export async function newPractice(profileId: string, input: unknown, llm: Llm): Promise<Result<PracticeSet>> {
  const p = parseInput(chatTarget, input);
  if (!p.ok) return fail("invalid");
  const { enrollmentId, lessonId } = p.data;
  const progress = await unlockedLesson(profileId, enrollmentId, lessonId);
  const context = progress && (await loadLessonContext(lessonId));
  if (!progress || !context) return fail("not_allowed");
  const learner = await prisma.languageLearner.findUnique({
    where: { profileId_languageCode: { profileId, languageCode: progress.enrollment.edition.book.languageCode } },
    select: { level: true },
  });

  let items: ItemPrivate[];
  try {
    const out = await llm.object({
      system: PRACTICE_SYSTEM,
      prompt: practicePrompt(context, SET_SIZE, learner?.level ?? "A0", await recentMistakes(enrollmentId, lessonId)),
      schema: generated,
    });
    items = out.items.map(toItem).filter((i) => i !== null).slice(0, SET_SIZE);
  } catch (e) {
    console.error("practice failed:", e instanceof Error ? e.message : e);
    return fail("ai_failed");
  }
  if (!items.length) return fail("ai_failed");

  // The keys stay here: the set is stored, the learner only gets the public view.
  const session = (await prisma.aiSession.findFirst({ where: { enrollmentId, lessonId, mode: MODE }, select: { id: true } }))
    ?? (await prisma.aiSession.create({ data: { enrollmentId, lessonId, mode: MODE }, select: { id: true } }));
  const set = await prisma.aiMessage.create({ data: { sessionId: session.id, role: "assistant", content: JSON.stringify(items) }, select: { id: true } });
  return ok({ setId: set.id, items: items.map(itemToPublic) });
}

const checkInput = z.object({ setId: z.string().max(64), itemIndex: z.number().int().min(0).max(SET_SIZE), answer: itemAnswer });

/** The key in words, shown after the learner has tried. */
function solution(item: ItemPrivate): string {
  if (item.kind === "choice") return item.answer.map((i) => item.options[i]).join(", ");
  if (item.kind === "order") return item.answer.join(" ");
  return item.kind === "match" ? "" : item.answers[0]!;
}

export async function checkPractice(profileId: string, input: unknown): Promise<Result<{ correct: boolean; solution: string }>> {
  const p = parseInput(checkInput, input);
  if (!p.ok) return fail("invalid");
  const set = await prisma.aiMessage.findFirst({
    where: { id: p.data.setId, role: "assistant", session: { mode: MODE, enrollment: { profileId } } },
    select: { content: true },
  });
  const item = set && (JSON.parse(set.content) as ItemPrivate[])[p.data.itemIndex];
  if (!item) return fail("not_allowed");
  return ok({ correct: gradeItem(item, p.data.answer), solution: solution(item) });
}
