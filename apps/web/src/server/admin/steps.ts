import { prisma, type Prisma } from "@tilchi/db";
import { privatePayload, stepTypes, toPublicPayload, type StepType } from "@tilchi/content-schema";
import { fail, ok, type Result } from "./result";
import { isEditable, type Status } from "./status";
import { starterPayload } from "@/lib/step-templates";

type Db = Prisma.TransactionClient | typeof prisma;
const LOCKED = "Nashr qilingan nashrni tahrirlab bo‘lmaydi, yangi versiya yarating";

export const isStepType = (t: string): t is StepType => (stepTypes as readonly string[]).includes(t);

/** "items.0.options: Required" style messages, readable by an editor. */
export function describeIssues(type: StepType, payload: unknown): string[] {
  const r = privatePayload[type].safeParse(payload);
  if (!r.success) return r.error.issues.map((i) => (i.path.length ? `${i.path.join(".")}: ` : "") + i.message);
  try { toPublicPayload(type, payload); } catch (e) { return [e instanceof Error ? e.message : "Ma’lumot noto‘g‘ri"]; }
  return [];
}

async function lessonCtx(db: Db, lessonId: string) {
  const l = await db.lesson.findUnique({
    where: { id: lessonId },
    select: { id: true, chapter: { select: { edition: { select: { status: true } } } }, words: { select: { wordId: true } } },
  });
  if (!l) return null;
  return { editable: isEditable(l.chapter.edition.status as Status), wordIds: new Set(l.words.map((w) => w.wordId)) };
}
const touch = (db: Db, lessonId: string) => db.lesson.update({ where: { id: lessonId }, data: { updatedAt: new Date() } }); // content changed: AI evals become stale

/** Vocab steps may only list words the lesson owns. */
function vocabIssue(type: StepType, payload: unknown, owned: Set<string>): string | null {
  if (type !== "vocab") return null;
  const ids = (payload as { wordIds?: string[] }).wordIds ?? [];
  return ids.every((i) => owned.has(i)) ? null : "wordIds: so‘z darsga biriktirilmagan";
}

export async function createStep(lessonId: string, type: string): Promise<Result<{ id: string }>> {
  if (!isStepType(type)) return fail("Noma’lum bosqich turi");
  return prisma.$transaction(async (tx) => {
    const c = await lessonCtx(tx, lessonId);
    if (!c) return fail("Dars topilmadi");
    if (!c.editable) return fail(LOCKED);
    const last = await tx.lessonStep.aggregate({ where: { lessonId }, _max: { order: true } });
    const payload = starterPayload(type, type === "vocab" ? [...c.wordIds] : []);
    const s = await tx.lessonStep.create({ data: { lessonId, type, order: (last._max.order ?? -1) + 1, payload: payload as Prisma.InputJsonValue } });
    await touch(tx, lessonId);
    return ok({ id: s.id });
  });
}

/** Saves a step's payload. `raw` is parsed here so the editor can send the textarea as is. */
export async function saveStep(stepId: string, raw: unknown): Promise<Result<{ issues?: string[] }>> {
  let payload = raw;
  if (typeof raw === "string") {
    try { payload = JSON.parse(raw); } catch { return fail("JSON noto‘g‘ri: " + (raw.trim() ? "sintaksis xatosi" : "bo‘sh")); }
  }
  return prisma.$transaction(async (tx) => {
    const s = await tx.lessonStep.findUnique({ where: { id: stepId }, select: { lessonId: true, type: true } });
    if (!s || !isStepType(s.type)) return fail("Bosqich topilmadi");
    const c = await lessonCtx(tx, s.lessonId);
    if (!c) return fail("Dars topilmadi");
    if (!c.editable) return fail(LOCKED);
    const issues = describeIssues(s.type, payload);
    const v = vocabIssue(s.type, payload, c.wordIds);
    if (v) issues.push(v);
    if (issues.length) return fail(issues.join("\n"));
    await tx.lessonStep.update({ where: { id: stepId }, data: { payload: payload as Prisma.InputJsonValue } });
    await touch(tx, s.lessonId);
    return ok({});
  });
}

export async function deleteStep(stepId: string): Promise<Result> {
  return prisma.$transaction(async (tx) => {
    const s = await tx.lessonStep.findUnique({ where: { id: stepId }, select: { lessonId: true } });
    if (!s) return fail("Bosqich topilmadi");
    const c = await lessonCtx(tx, s.lessonId);
    if (!c?.editable) return fail(c ? LOCKED : "Dars topilmadi");
    await tx.lessonStep.delete({ where: { id: stepId } });
    const rest = await tx.lessonStep.findMany({ where: { lessonId: s.lessonId }, orderBy: { order: "asc" }, select: { id: true } });
    for (const [i, r] of rest.entries()) await tx.lessonStep.update({ where: { id: r.id }, data: { order: i } });
    await touch(tx, s.lessonId);
    return ok(undefined);
  });
}

export async function moveStep(stepId: string, delta: -1 | 1): Promise<Result> {
  return prisma.$transaction(async (tx) => {
    const s = await tx.lessonStep.findUnique({ where: { id: stepId }, select: { lessonId: true } });
    if (!s) return fail("Bosqich topilmadi");
    const c = await lessonCtx(tx, s.lessonId);
    if (!c?.editable) return fail(c ? LOCKED : "Dars topilmadi");
    const all = await tx.lessonStep.findMany({ where: { lessonId: s.lessonId }, orderBy: { order: "asc" }, select: { id: true } });
    const i = all.findIndex((x) => x.id === stepId), j = i + delta;
    if (j < 0 || j >= all.length) return ok(undefined);
    const ids = all.map((x) => x.id);
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    for (const [k, id] of ids.entries()) await tx.lessonStep.update({ where: { id }, data: { order: k } });
    await touch(tx, s.lessonId);
    return ok(undefined);
  });
}
