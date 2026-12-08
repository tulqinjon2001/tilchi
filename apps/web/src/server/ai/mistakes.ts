import { prisma } from "@tilchi/db";
import { itemPrivate, type ItemPrivate } from "@tilchi/content-schema";

type Logged = { itemIndex?: number; kind?: string; selected?: number[]; text?: string; sequence?: string[] };

function said(item: ItemPrivate, a: Logged): string {
  if (item.kind === "choice") return (a.selected ?? []).map((i) => item.options[i]).join(", ");
  return a.text ?? a.sequence?.join(" ") ?? "";
}

/**
 * The learner's latest wrong exercise answers in this lesson, in words. Quiz answers are left out:
 * knowing them, the assistant could be talked into giving the quiz away.
 */
export async function recentMistakes(enrollmentId: string, lessonId: string, take = 5): Promise<string[]> {
  const steps = await prisma.lessonStep.findMany({ where: { lessonId, type: { in: ["exercise", "listen"] } }, select: { id: true, payload: true } });
  if (!steps.length) return [];
  const wrong = await prisma.attemptLog.findMany({
    where: { enrollmentId, stepId: { in: steps.map((s) => s.id) }, isCorrect: false },
    orderBy: { createdAt: "desc" }, take, select: { stepId: true, answer: true },
  });
  return wrong.flatMap((w) => {
    const payload = steps.find((s) => s.id === w.stepId)!.payload as { item?: unknown; items?: unknown[] };
    const answer = w.answer as Logged;
    const item = itemPrivate.safeParse(payload.items?.[answer.itemIndex ?? 0] ?? payload.item);
    if (!item.success) return [];
    const prompt = "prompt" in item.data ? item.data.prompt : "";
    return [`${prompt ?? ""} → o‘quvchi javobi: “${said(item.data, answer)}”`.trim()];
  });
}
