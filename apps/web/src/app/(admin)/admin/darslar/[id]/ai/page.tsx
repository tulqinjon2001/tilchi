import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@tilchi/db";
import { requireStaff } from "@/server/admin/guard";
import { isEditable, type Status } from "@/server/admin/status";
import { evalStatus, formatPairs, MIN_EVAL_CASES, MIN_EVAL_PASS_RATE } from "@/lib/ai-text";
import { AiEditor } from "@/components/admin/ai-editor";
import { StatusBadge } from "@/components/admin/fields";

export const maxDuration = 300; // an evaluation asks the model ~2 calls per question

export default async function LessonAiPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: { aiGuide: true, evalCases: { orderBy: { id: "asc" } }, chapter: { include: { edition: { include: { book: { select: { title: true } } } } } } },
  });
  if (!lesson) notFound();
  const edition = lesson.chapter.edition;
  const locked = !isEditable(edition.status as Status);
  const g = lesson.aiGuide;
  const st = evalStatus(lesson.evalCases, lesson.updatedAt, g?.updatedAt ?? null);
  const mistakes = ((g?.commonMistakes ?? []) as { mistake: string; explanation: string }[]).map((m) => [m.mistake, m.explanation] as [string, string]);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href={`/admin/darslar/${id}`} className="text-sm underline">← {lesson.title}</Link>
        <div className="mt-1 flex items-center gap-3">
          <h1 className="text-2xl font-semibold">AI qo‘llanma va sinov</h1>
          <StatusBadge status={edition.status} />
        </div>
        {locked && <p className="text-sm text-amber-700">Nashr qilingan nashrni tahrirlab bo‘lmaydi, yangi versiya yarating.</p>}
      </div>

      <div className={`rounded-lg border p-3 text-sm ${st.ready ? "border-green-300 bg-green-50 text-green-900" : "border-amber-300 bg-amber-50 text-amber-900"}`}>
        {st.ready ? "Sinov tayyor: nashr uchun shartlar bajarilgan." : (
          <ul className="list-disc space-y-0.5 pl-5">
            {st.total < MIN_EVAL_CASES && <li>Oltin savollar yetarli emas: {st.total}/{MIN_EVAL_CASES}</li>}
            {st.total >= MIN_EVAL_CASES && st.run < st.total && <li>Sinov to‘liq o‘tkazilmagan ({st.run}/{st.total})</li>}
            {st.run === st.total && st.total > 0 && st.rate < MIN_EVAL_PASS_RATE && <li>Natija {Math.round(st.rate * 100)}%, kamida {MIN_EVAL_PASS_RATE * 100}% kerak</li>}
            {st.stale && <li>Dars yoki qo‘llanma sinovdan keyin o‘zgargan, sinovni qayta o‘tkazing</li>}
            {!g && <li>AI qo‘llanma yo‘q</li>}
          </ul>
        )}
      </div>

      <AiEditor
        lessonId={id} locked={locked} hasGuide={!!g} canRun={!!(process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY)}
        initial={{ goals: g?.goals ?? "", grammarNotes: g?.grammarNotes ?? "", scopeLimits: g?.scopeLimits ?? "", mistakes: formatPairs(mistakes), answerKeys: g ? JSON.stringify(g.answerKeys, null, 2) : "[]" }}
        cases={lesson.evalCases.map((c) => ({ id: c.id, question: c.question, expected: c.expected, lastPassed: c.lastPassed, lastRunAt: c.lastRunAt?.toISOString() ?? null }))}
      />
    </div>
  );
}
