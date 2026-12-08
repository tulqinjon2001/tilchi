"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@tilchi/db";
import { importLesson } from "./import-lesson";
import { requireAdmin, requireStaff } from "./guard";
import * as cat from "./catalog-admin";
import * as placement from "./placement-admin";
import * as st from "./structure";
import { changeEditionStatus, createNewVersion } from "./editions";
import type { PublishIssue } from "./publish-rules";
import type { Result } from "./result";
import type { Status } from "./status";

/** What every admin form gets back. Success either redirects or returns { saved: true }. */
export type FormState = { error?: string; saved?: boolean; issues?: PublishIssue[] };

/** HTML form -> plain object. Checkboxes are absent when unchecked (the schemas default them to false). */
function fields(fd: FormData): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && !k.startsWith("$ACTION")) o[k] = v;
  return o;
}

function done<T>(r: Result<T>, paths: string[], then?: (data: T) => string): FormState {
  if (!r.ok) return { error: r.error };
  for (const p of paths) revalidatePath(p);
  if (then) redirect(then(r.data));
  return { saved: true };
}

// ----- languages / holders (admin) -----
export async function saveLanguageAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  return done(await cat.saveLanguage(fields(fd)), ["/admin/tillar"]);
}
export async function createHolderAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  return done(await cat.createHolder(fields(fd)), ["/admin/huquq-egalari"], (d) => `/admin/huquq-egalari/${d.id}`);
}
export async function updateHolderAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  return done(await cat.updateHolder(id, fields(fd)), ["/admin/huquq-egalari", `/admin/huquq-egalari/${id}`]);
}
export async function deleteHolderAction(id: string, _: FormState): Promise<FormState> {
  await requireAdmin();
  return done(await cat.deleteHolder(id), ["/admin/huquq-egalari"], () => "/admin/huquq-egalari");
}

// ----- books (staff; delete = admin) -----
export async function createBookAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  return done(await cat.createBook(fields(fd)), ["/admin"], (d) => `/admin/kitoblar/${d.id}`);
}
export async function updateBookAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  return done(await cat.updateBook(id, fields(fd)), ["/admin", `/admin/kitoblar/${id}`]);
}
export async function deleteBookAction(id: string, _: FormState): Promise<FormState> {
  await requireAdmin();
  return done(await cat.deleteBook(id), ["/admin"], () => "/admin");
}
export async function addContributorAction(bookId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  return done(await cat.addContributor(bookId, fields(fd)), [`/admin/kitoblar/${bookId}`]);
}
export async function removeContributorAction(bookId: string, holderId: string, role: string, _: FormState): Promise<FormState> {
  await requireStaff();
  return done(await cat.removeContributor(bookId, holderId, role), [`/admin/kitoblar/${bookId}`]);
}

// ----- editions -----
export async function createEditionAction(bookId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  return done(await cat.createEdition(bookId, fields(fd)), [`/admin/kitoblar/${bookId}`], (d) => `/admin/nashrlar/${d.id}`);
}
export async function updateEditionAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  return done(await cat.updateEdition(id, fields(fd)), [`/admin/nashrlar/${id}`]);
}
export async function deleteEditionAction(id: string, bookId: string, _: FormState): Promise<FormState> {
  await requireAdmin();
  return done(await cat.deleteEdition(id), [`/admin/kitoblar/${bookId}`], () => `/admin/kitoblar/${bookId}`);
}

/** The role comes from the session, never from the form. */
export async function changeStatusAction(editionId: string, to: Status, _: FormState): Promise<FormState> {
  const session = await requireStaff();
  const res = await changeEditionStatus(editionId, to, (session.user as { role?: string }).role);
  revalidatePath(`/admin/nashrlar/${editionId}`);
  if (res.ok) return { saved: true };
  if (res.reason === "blocked") return { error: "Nashr shartlari bajarilmagan", issues: res.issues };
  if (res.reason === "not_found") return { error: "Nashr topilmadi" };
  return { error: "Bu holat o‘zgarishi mumkin emas yoki sizda ruxsat yo‘q" };
}

export async function newVersionAction(editionId: string, _: FormState): Promise<FormState> {
  await requireStaff();
  const res = await createNewVersion(editionId);
  if (res.ok) redirect(`/admin/nashrlar/${res.editionId}`);
  return { error: { not_found: "Nashr topilmadi", not_published: "Faqat nashr qilingan nashrdan versiya yaratiladi", draft_exists: "Bu kitobda tugallanmagan nashr bor, avval uni yakunlang" }[res.reason] };
}

// ----- licenses (admin only) -----
export async function addLicenseAction(editionId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  return done(await cat.addLicense(editionId, fields(fd)), [`/admin/nashrlar/${editionId}`, "/admin"]);
}
export async function updateLicenseAction(id: string, editionId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  return done(await cat.updateLicense(id, fields(fd)), [`/admin/nashrlar/${editionId}`, "/admin"]);
}
export async function deleteLicenseAction(id: string, editionId: string, _: FormState): Promise<FormState> {
  await requireAdmin();
  return done(await cat.deleteLicense(id), [`/admin/nashrlar/${editionId}`, "/admin"]);
}

// ----- structure (staff) -----
const tz = (editionId: string) => `/admin/nashrlar/${editionId}/tuzilma`;

export async function createChapterAction(editionId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  return done(await st.createChapter(editionId, fields(fd)), [tz(editionId)]);
}
export async function updateChapterAction(editionId: string, id: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  return done(await st.updateChapter(id, fields(fd)), [tz(editionId)]);
}
export async function deleteChapterAction(editionId: string, id: string, _: FormState): Promise<FormState> {
  await requireStaff();
  return done(await st.deleteChapter(id), [tz(editionId), `/admin/nashrlar/${editionId}`]);
}
export async function createLessonAction(editionId: string, chapterId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  return done(await st.createLesson(chapterId, fields(fd)), [tz(editionId)], (d) => `/admin/darslar/${d.id}`);
}
export async function updateLessonAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  return done(await st.updateLesson(id, fields(fd)), [`/admin/darslar/${id}`]);
}
export async function deleteLessonAction(editionId: string, id: string, _: FormState): Promise<FormState> {
  await requireStaff();
  return done(await st.deleteLesson(id), [tz(editionId)], () => tz(editionId));
}
/** Called directly by the drag-and-drop editor (not a form). */
export async function saveLayoutAction(editionId: string, layout: unknown): Promise<FormState> {
  await requireStaff();
  return done(await st.saveLayout(editionId, layout), [tz(editionId)]);
}

// ----- words (staff) -----
export async function createWordAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  return done(await st.createWord(fields(fd)), ["/admin/sozlar"], (d) => `/admin/sozlar/${d.id}`);
}
export async function updateWordAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  return done(await st.updateWord(id, fields(fd)), ["/admin/sozlar", `/admin/sozlar/${id}`]);
}
export async function deleteWordAction(id: string, _: FormState): Promise<FormState> {
  await requireStaff();
  return done(await st.deleteWord(id), ["/admin/sozlar"], () => "/admin/sozlar");
}
export async function attachWordAction(lessonId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  return done(await st.attachWord(lessonId, String(fd.get("wordId") ?? "")), [`/admin/darslar/${lessonId}`]);
}
export async function detachWordAction(lessonId: string, wordId: string, _: FormState): Promise<FormState> {
  await requireStaff();
  return done(await st.detachWord(lessonId, wordId), [`/admin/darslar/${lessonId}`]);
}

// ----- lesson steps (staff) -----
import * as steps from "./steps";
const lp = (lessonId: string) => `/admin/darslar/${lessonId}`;

export async function createStepAction(lessonId: string, type: string): Promise<FormState> {
  await requireStaff();
  return done(await steps.createStep(lessonId, type), [lp(lessonId)]);
}
/** `payload` is the raw JSON text from the editor. */
export async function saveStepAction(lessonId: string, stepId: string, payload: string): Promise<FormState> {
  await requireStaff();
  return done(await steps.saveStep(stepId, payload), [lp(lessonId)]);
}
export async function deleteStepAction(lessonId: string, stepId: string): Promise<FormState> {
  await requireStaff();
  return done(await steps.deleteStep(stepId), [lp(lessonId)]);
}
export async function moveStepAction(lessonId: string, stepId: string, delta: -1 | 1): Promise<FormState> {
  await requireStaff();
  return done(await steps.moveStep(stepId, delta), [lp(lessonId)]);
}

// ----- private files (admin) -----
export async function setEditionSourceAction(editionId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const key = String(fd.get("sourceFileUrl") ?? "").trim();
  return done(await cat.setEditionSource(editionId, key || null), [`/admin/nashrlar/${editionId}`]);
}

// ----- AI guide, golden questions, evaluation (staff) -----
import * as aiAdmin from "./ai-admin";
import { draftGuide, type GuideDraft } from "../ai/draft";
import { runEval, type CaseResult, type EvalSummary } from "../ai/eval";
import { AiNotConfigured, getLlm } from "../ai/llm";
const aip = (lessonId: string) => `/admin/darslar/${lessonId}/ai`;

export async function saveGuideAction(lessonId: string, input: unknown): Promise<FormState> {
  await requireStaff();
  return done(await aiAdmin.saveGuide(lessonId, input), [aip(lessonId), `/admin/darslar/${lessonId}`]);
}
export async function addCasesAction(lessonId: string, text: string): Promise<FormState & { added?: number; skipped?: number }> {
  await requireStaff();
  const r = await aiAdmin.addEvalCases(lessonId, text);
  if (!r.ok) return { error: r.error };
  revalidatePath(aip(lessonId));
  return { saved: true, ...r.data };
}
export async function updateCaseAction(lessonId: string, id: string, input: unknown): Promise<FormState> {
  await requireStaff();
  return done(await aiAdmin.updateEvalCase(id, input), [aip(lessonId)]);
}
export async function deleteCaseAction(lessonId: string, id: string): Promise<FormState> {
  await requireStaff();
  return done(await aiAdmin.deleteEvalCase(id), [aip(lessonId)]);
}

const aiError = (e: unknown) => (e instanceof AiNotConfigured ? e.message : e instanceof Error ? e.message : "AI xatosi");

export async function draftGuideAction(lessonId: string): Promise<{ error?: string; draft?: GuideDraft }> {
  await requireStaff();
  try {
    const r = await draftGuide(lessonId, getLlm());
    return r.ok ? { draft: r.data.draft } : { error: r.error };
  } catch (e) { return { error: aiError(e) }; }
}
export async function runEvalAction(lessonId: string): Promise<{ error?: string; summary?: EvalSummary; results?: CaseResult[] }> {
  await requireStaff();
  try {
    const r = await runEval(lessonId, getLlm());
    if (!r.ok) return { error: r.error };
    revalidatePath(aip(lessonId));
    return r.data;
  } catch (e) { return { error: aiError(e) }; }
}

// ----- placement test questions (staff) -----
export async function savePlacementAction(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  return done(await placement.savePlacementQuestion(id, fields(fd)), ["/admin/daraja-testi"]);
}
export async function deletePlacementAction(id: string, _: FormState): Promise<FormState> {
  await requireStaff();
  return done(await placement.deletePlacementQuestion(id), ["/admin/daraja-testi"]);
}

// ----- lesson import from the source PDF (admin only, like the PDF) -----
export async function importLessonAction(editionId: string, _: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const chapterId = String(fd.get("chapterId") ?? "");
  // The chapter comes from the form: it must belong to the edition whose page this is.
  if (!(await prisma.chapter.count({ where: { id: chapterId, editionId } }))) return { error: "Bob topilmadi" };
  let r: Awaited<ReturnType<typeof importLesson>>;
  try {
    r = await importLesson(chapterId, Number(fd.get("from")), Number(fd.get("to")), getLlm());
  } catch (e) { return { error: aiError(e) }; }
  const page = `/admin/nashrlar/${editionId}/import`;
  return done(r, [page, tz(editionId), `/admin/nashrlar/${editionId}`], (d) => {
    const q = new URLSearchParams({ dars: d.lessonId, yangi: String(d.newWords), tashlandi: String(d.dropped), bor: d.knownWords.join(", ") });
    return `${page}?${q}`;
  });
}

// ----- feedback from learners (admin) -----
export async function markFeedbackAction(id: string, handled: boolean, _: FormState): Promise<FormState> {
  await requireAdmin();
  await prisma.feedback.updateMany({ where: { id }, data: { handledAt: handled ? new Date() : null } });
  revalidatePath("/admin/fikrlar");
  return {};
}
