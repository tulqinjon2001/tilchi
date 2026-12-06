import { privatePayload, stepTypes, type StepType } from "@tilchi/content-schema";

/**
 * Publishing gate. Pure functions over a plain snapshot, so every rule is unit-testable and the
 * server action re-runs the exact same check inside the publishing transaction.
 * An edition goes live only when this returns no issues.
 */
export const MIN_EVAL_CASES = 20; // "oltin savollar: 20-30 ta"
export const MIN_EVAL_PASS_RATE = 0.9;
const CEFR = ["A0", "A1", "A2", "B1", "B2", "C1"];

export interface PublishInput {
  book: {
    title: string;
    description: string;
    levelFrom: string;
    levelTo: string;
    contributors: { role: string; holder: { name: string; bio: string | null } }[];
  };
  licenses: { expiresAt: Date | null; documentUrl: string | null }[];
  chapters: {
    id: string;
    title: string;
    lessons: {
      id: string;
      title: string;
      passScore: number;
      updatedAt: Date;
      steps: { id: string; type: string; payload: unknown }[];
      aiGuide: {
        goals: string; grammarNotes: string; scopeLimits: string; answerKeys: unknown; updatedAt: Date;
      } | null;
      evalCases: { lastPassed: boolean | null; lastRunAt: Date | null }[];
    }[];
  }[];
}

export type IssueScope = { kind: "book" } | { kind: "chapter"; id: string; title: string } | { kind: "lesson"; id: string; title: string };
export interface PublishIssue {
  code: string;
  scope: IssueScope;
  message: string; // Uzbek, shown to editors
}

const BOOK: IssueScope = { kind: "book" };
const blank = (s: string | null | undefined) => !s || s.trim().length === 0;
const nonEmptyJson = (v: unknown) =>
  v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0) && !(typeof v === "object" && !Array.isArray(v) && Object.keys(v as object).length === 0);

export function checkPublishRules(input: PublishInput, now: Date = new Date()): PublishIssue[] {
  const issues: PublishIssue[] = [];
  const add = (code: string, scope: IssueScope, message: string) => issues.push({ code, scope, message });

  // --- book + rights holders ---
  const { book } = input;
  if (blank(book.title)) add("book.title", BOOK, "Kitob nomi kiritilmagan");
  if (blank(book.description)) add("book.description", BOOK, "Kitobning o‘zbekcha tavsifi kiritilmagan");
  if (CEFR.indexOf(book.levelFrom) > CEFR.indexOf(book.levelTo)) add("book.levels", BOOK, "Boshlang‘ich daraja yakuniy darajadan yuqori");

  const roles = new Set(book.contributors.map((c) => c.role));
  if (!roles.has("AUTHOR") && !roles.has("CO_AUTHOR")) add("holder.author", BOOK, "Kamida bitta muallif ko‘rsatilishi kerak");
  if (!roles.has("PUBLISHER") && !roles.has("RIGHTS_HOLDER")) add("holder.owner", BOOK, "Nashriyot yoki huquq egasi ko‘rsatilishi kerak");
  for (const c of book.contributors) {
    if (blank(c.holder.bio)) add("holder.bio", BOOK, `“${c.holder.name}” uchun qisqa tavsif (bio) to‘ldirilmagan`);
  }

  // --- license: at least one valid one, with the signed document uploaded ---
  const valid = input.licenses.filter((l) => !l.expiresAt || l.expiresAt.getTime() > now.getTime());
  if (input.licenses.length === 0) add("license.missing", BOOK, "Ruxsat (litsenziya) kiritilmagan");
  else if (valid.length === 0) add("license.expired", BOOK, "Ruxsat muddati tugagan");
  else if (!valid.some((l) => !blank(l.documentUrl))) add("license.document", BOOK, "Ruxsat hujjati yuklanmagan");

  // --- structure ---
  if (input.chapters.length === 0) add("structure.empty", BOOK, "Nashrda birorta ham bob yo‘q");
  for (const ch of input.chapters) {
    const chapter: IssueScope = { kind: "chapter", id: ch.id, title: ch.title };
    if (ch.lessons.length === 0) add("chapter.empty", chapter, `“${ch.title}” bobida darslar yo‘q`);

    for (const l of ch.lessons) {
      const lesson: IssueScope = { kind: "lesson", id: l.id, title: l.title };
      const lAdd = (code: string, message: string) => add(code, lesson, `“${l.title}”: ${message}`);

      // completeness: steps validate, and the core ones exist
      if (l.steps.length === 0) lAdd("lesson.no_steps", "bosqichlar yo‘q");
      const present = new Set<string>();
      for (const [i, s] of l.steps.entries()) {
        if (!(stepTypes as readonly string[]).includes(s.type)) {
          lAdd("step.type", `${i + 1}-bosqich turi noma’lum (${s.type})`);
          continue;
        }
        present.add(s.type);
        if (!privatePayload[s.type as StepType].safeParse(s.payload).success) lAdd("step.invalid", `${i + 1}-bosqich (${s.type}) ma’lumoti noto‘g‘ri`);
      }
      for (const [type, label] of [["material", "asl material"], ["explain", "o‘zbekcha tushuntirish"], ["quiz", "yakuniy test"]] as const) {
        if (l.steps.length > 0 && !present.has(type)) lAdd(`lesson.missing_${type}`, `${label} bosqichi yo‘q`);
      }
      if (!(l.passScore > 0 && l.passScore <= 1)) lAdd("lesson.pass_score", "o‘tish bali 0 dan 1 gacha bo‘lishi kerak");

      // AI guide
      const g = l.aiGuide;
      if (!g) lAdd("guide.missing", "AI qo‘llanma yo‘q");
      else {
        if (blank(g.goals)) lAdd("guide.goals", "AI qo‘llanmada dars maqsadi bo‘sh");
        if (blank(g.grammarNotes)) lAdd("guide.grammar", "AI qo‘llanmada grammatika qoidalari bo‘sh");
        if (blank(g.scopeLimits)) lAdd("guide.scope", "AI qo‘llanmada chegara (o‘tilgan material) bo‘sh");
        if (!nonEmptyJson(g.answerKeys)) lAdd("guide.keys", "AI qo‘llanmada javob kalitlari bo‘sh");
      }

      // AI eval: enough golden questions, all run, >= 90% passed, and not older than the content
      const cases = l.evalCases;
      if (cases.length < MIN_EVAL_CASES) lAdd("eval.count", `oltin savollar yetarli emas (${cases.length}/${MIN_EVAL_CASES})`);
      else if (cases.some((c) => c.lastPassed === null || !c.lastRunAt)) lAdd("eval.not_run", "AI sinovi hali to‘liq o‘tkazilmagan");
      else {
        const rate = cases.filter((c) => c.lastPassed).length / cases.length;
        if (rate < MIN_EVAL_PASS_RATE) lAdd("eval.failed", `AI sinovi ${Math.round(rate * 100)}% (kamida ${MIN_EVAL_PASS_RATE * 100}% kerak)`);
        const oldestRun = Math.min(...cases.map((c) => c.lastRunAt!.getTime()));
        const lastEdit = Math.max(l.updatedAt.getTime(), g?.updatedAt.getTime() ?? 0);
        if (lastEdit > oldestRun) lAdd("eval.stale", "dars yoki AI qo‘llanma sinovdan keyin o‘zgargan, sinovni qayta o‘tkazing");
      }
    }
  }
  return issues;
}
