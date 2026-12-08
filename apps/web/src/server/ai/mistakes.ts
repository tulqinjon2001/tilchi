import { prisma } from "@tilchi/db";
import { itemPrivate, type ItemPrivate } from "@tilchi/content-schema";
import { topics as en } from "@tilchi/lang-en";
import { topics as ru } from "@tilchi/lang-ru";
import { z } from "zod";
import type { Llm } from "./llm";
import { TAGGER_SYSTEM, tagPrompt } from "./prompts";

type Logged = { itemIndex?: number; selected?: number[]; text?: string; sequence?: string[]; pairs?: [number, number][] };
type Step = { id: string; payload: unknown };
type Wrong = { stepId: string; answer: unknown };

const pairsInWords = (item: Extract<ItemPrivate, { kind: "match" }>, pairs: [number, number][]) =>
  pairs.map(([l, r]) => `${item.left[l]} = ${item.right[r]}`).join(", ");

/** The key in words. */
export function rightAnswer(item: ItemPrivate): string {
  if (item.kind === "choice") return item.answer.map((i) => item.options[i]).join(", ");
  if (item.kind === "order") return item.answer.join(" ");
  if (item.kind === "match") return pairsInWords(item, item.pairs);
  return item.answers[0]!;
}

function said(item: ItemPrivate, a: Logged): string {
  if (item.kind === "choice") return (a.selected ?? []).map((i) => item.options[i]).join(", ");
  if (item.kind === "match") return pairsInWords(item, a.pairs ?? []);
  return (a.text ?? a.sequence?.join(" ") ?? "").slice(0, 200);
}

/** The item a logged answer was about, if the lesson still has it. */
function answered(steps: Step[], w: Wrong) {
  const payload = steps.find((s) => s.id === w.stepId)?.payload as { item?: unknown; items?: unknown[] } | undefined;
  const answer = w.answer as Logged;
  const item = itemPrivate.safeParse(payload?.items?.[answer.itemIndex ?? 0] ?? payload?.item);
  if (!item.success) return null;
  return { item: item.data, prompt: ("prompt" in item.data ? item.data.prompt : "") ?? "", said: said(item.data, answer) };
}

/**
 * Only practice steps count as mistakes the AI may look at. Quiz answers are left out: knowing them,
 * the assistant could be talked into giving the quiz away, and topic counts would betray which
 * answer of an unfinished run was wrong.
 */
const PRACTICE_STEPS = ["exercise", "listen"];

/** The learner's latest wrong exercise answers in this lesson, in words. */
export async function recentMistakes(enrollmentId: string, lessonId: string, take = 5): Promise<string[]> {
  const steps = await prisma.lessonStep.findMany({ where: { lessonId, type: { in: PRACTICE_STEPS } }, select: { id: true, payload: true } });
  if (!steps.length) return [];
  const wrong = await prisma.attemptLog.findMany({
    where: { enrollmentId, stepId: { in: steps.map((s) => s.id) }, isCorrect: false },
    orderBy: { createdAt: "desc" }, take, select: { stepId: true, answer: true },
  });
  return wrong.flatMap((w) => {
    const a = answered(steps, w);
    return a ? [`${a.prompt} → o‘quvchi javobi: “${a.said}”`.trim()] : [];
  });
}

/** One mistake as the tagger sees it. */
export const tagLine = (prompt: string, right: string, said: string) => `Topshiriq: ${prompt} | To‘g‘ri javob: ${right} | O‘quvchi javobi: ${said}`;

export const TOPICS: Record<string, readonly { tag: string; label: string }[]> = { en, ru };
/** Marks an answer that fits no topic, so it is not sent to the model again. */
const NO_TOPIC = "other";
const WINDOW_MS = 30 * 864e5;
const TAG_BATCH = 20;
const SHOWN = 5;

export const tagged = z.object({ results: z.array(z.object({ n: z.number(), tags: z.array(z.string()) })) });

export type WeakTopic = { tag: string; label: string; count: number; editionId: string; lessonId: string; lessonTitle: string };

/**
 * What the learner gets wrong most in this language over the last 30 days. Mistakes not yet given a
 * topic are tagged first; if the model is unavailable, the already tagged ones are still counted.
 */
export async function weakTopics(profileId: string, languageCode: string, llm: Llm | null, now = new Date()): Promise<WeakTopic[]> {
  const topics = TOPICS[languageCode];
  if (!topics) return [];
  const wrong = await prisma.attemptLog.findMany({
    where: {
      isCorrect: false,
      createdAt: { gte: new Date(now.getTime() - WINDOW_MS) },
      enrollment: { profileId, edition: { book: { languageCode } } },
    },
    orderBy: { createdAt: "desc" }, take: 300,
    select: { id: true, stepId: true, lessonId: true, answer: true, mistakeTags: true, enrollment: { select: { editionId: true } } },
  });
  const steps = await prisma.lessonStep.findMany({
    where: { id: { in: [...new Set(wrong.map((w) => w.stepId))] }, type: { in: PRACTICE_STEPS } },
    select: { id: true, payload: true },
  });

  const untagged = wrong
    .filter((w) => !w.mistakeTags.length)
    .flatMap((w) => {
      const a = answered(steps, w);
      return a ? [{ row: w, line: tagLine(a.prompt, rightAnswer(a.item), a.said) }] : [];
    })
    .slice(0, TAG_BATCH);
  if (llm && untagged.length) {
    try {
      const out = await llm.object({ system: TAGGER_SYSTEM, prompt: tagPrompt(topics, untagged.map((u) => u.line)), schema: tagged });
      for (const r of out.results) {
        const row = untagged[r.n - 1]?.row;
        if (!row) continue;
        const tags = [...new Set(r.tags.filter((t) => topics.some((x) => x.tag === t)))].slice(0, 2);
        row.mistakeTags = tags.length ? tags : [NO_TOPIC];
        await prisma.attemptLog.update({ where: { id: row.id }, data: { mistakeTags: row.mistakeTags } });
      }
    } catch (e) {
      console.error("tagging failed:", e instanceof Error ? e.message : e);
    }
  }

  const practice = new Set(steps.map((s) => s.id));
  const found = topics
    .map((t) => {
      const hits = wrong.filter((w) => practice.has(w.stepId) && w.mistakeTags.includes(t.tag));
      return { ...t, count: hits.length, latest: hits[0] };
    })
    .filter((t) => t.latest)
    .sort((a, b) => b.count - a.count)
    .slice(0, SHOWN);
  const lessons = await prisma.lesson.findMany({ where: { id: { in: found.map((t) => t.latest!.lessonId) } }, select: { id: true, title: true } });
  return found.map(({ tag, label, count, latest }) => ({
    tag, label, count,
    editionId: latest!.enrollment.editionId,
    lessonId: latest!.lessonId,
    lessonTitle: lessons.find((l) => l.id === latest!.lessonId)?.title ?? "",
  }));
}
