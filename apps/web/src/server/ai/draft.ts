import { z } from "zod";
import { fail, ok, type Result } from "../admin/result";
import { loadLessonContext } from "./context";
import type { Llm } from "./llm";
import { DRAFT_SYSTEM, draftPrompt } from "./prompts";

const draftSchema = z.object({
  goals: z.string(),
  grammarNotes: z.string(),
  scopeLimits: z.string(),
  commonMistakes: z.array(z.object({ mistake: z.string(), explanation: z.string() })),
  answerKeys: z.array(z.object({ question: z.string(), answers: z.array(z.string()), note: z.string().optional() })),
  evalCases: z.array(z.object({ question: z.string(), expected: z.string() })),
});
export type GuideDraft = z.infer<typeof draftSchema>;

/** A proposal only: nothing is saved. The editor reviews, edits and saves it like any other text. */
export async function draftGuide(lessonId: string, llm: Llm): Promise<Result<{ draft: GuideDraft }>> {
  const ctx = await loadLessonContext(lessonId);
  if (!ctx) return fail("Dars topilmadi");
  if (!ctx.steps.some((s) => s.text.trim()) && ctx.words.length === 0) return fail("Qoralama uchun dars materiali yo‘q: avval bosqich va so‘zlarni qo‘shing");
  try {
    const draft = await llm.object({ system: DRAFT_SYSTEM, prompt: draftPrompt(ctx), schema: draftSchema });
    return ok({ draft: { ...draft, evalCases: draft.evalCases.filter((c) => c.question.trim() && c.expected.trim()).slice(0, 30) } });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Model xatosi");
  }
}
