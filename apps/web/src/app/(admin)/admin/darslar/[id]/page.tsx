import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@tilchi/db";
import { requireStaff } from "@/server/admin/guard";
import { isEditable, type Status } from "@/server/admin/status";
import { attachWordAction, deleteLessonAction, detachWordAction, updateLessonAction } from "@/server/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Field, Section, SelectField, StatusBadge } from "@/components/admin/fields";
import { StepEditor } from "@/components/admin/step-editor";
import type { StepType } from "@tilchi/content-schema";

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: {
      chapter: { include: { edition: { include: { book: { select: { title: true, languageCode: true } } } } } },
      words: { include: { word: true }, orderBy: { word: { lemma: "asc" } } },
      steps: { orderBy: { order: "asc" } },
    },
  });
  if (!lesson) notFound();
  const edition = lesson.chapter.edition;
  const editable = isEditable(edition.status as Status);
  const attached = new Set(lesson.words.map((w) => w.wordId));
  const candidates = editable
    ? (await prisma.word.findMany({ where: { languageCode: edition.book.languageCode }, orderBy: { lemma: "asc" }, take: 500 })).filter((w) => !attached.has(w.id))
    : [];

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href={`/admin/nashrlar/${edition.id}/tuzilma`} className="text-sm underline">← {edition.book.title} · {lesson.chapter.title}</Link>
        <div className="mt-1 flex items-center gap-3">
          <h1 className="text-2xl font-semibold">{lesson.title}</h1>
          <StatusBadge status={edition.status} />
        </div>
        {!editable && <p className="text-sm text-amber-700">Nashr qilingan nashrni tahrirlab bo‘lmaydi, yangi versiya yarating.</p>}
      </div>

      <Section title="Dars ma’lumoti">
        <ActionForm action={updateLessonAction.bind(null, id)} submit="Saqlash">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Dars nomi" name="title" required defaultValue={lesson.title} disabled={!editable} />
            <Field label="Slug" name="slug" required defaultValue={lesson.slug} disabled={!editable} />
            <Field label="Kitob sahifasi" name="pageRef" defaultValue={lesson.pageRef} disabled={!editable} />
            <Field label="O‘tish bali (0–1)" name="passScore" type="number" defaultValue={lesson.passScore} disabled={!editable} />
            <Field label="XP mukofoti" name="xpReward" type="number" defaultValue={lesson.xpReward} disabled={!editable} />
          </div>
        </ActionForm>
      </Section>

      <Section title={`Dars so‘zlari (${lesson.words.length})`}>
        {lesson.words.length === 0 && <p className="text-sm text-neutral-500">So‘z biriktirilmagan.</p>}
        <ul className="space-y-1">
          {lesson.words.map((lw) => (
            <li key={lw.wordId} className="flex items-center gap-3 rounded border px-3 py-1.5 text-sm">
              <span className="font-medium">{lw.word.lemma}</span>
              <span className="text-xs text-neutral-500">{lw.word.pos}</span>
              <span className="flex-1 text-neutral-600">{lw.word.translation}</span>
              {editable && <ActionForm action={detachWordAction.bind(null, id, lw.wordId)} submit="Olib tashlash" variant="plain" className="" />}
            </li>
          ))}
        </ul>
        {editable && (
          <ActionForm action={attachWordAction.bind(null, id)} submit="Biriktirish" variant="plain" className="flex flex-wrap items-end gap-3">
            <SelectField label="So‘z qo‘shish" name="wordId" required options={candidates.map((w) => ({ value: w.id, label: `${w.lemma} (${w.pos}) — ${w.translation}` }))} />
          </ActionForm>
        )}
        <p className="text-xs text-neutral-500">Yangi so‘z kerak bo‘lsa, <Link href="/admin/sozlar" className="underline">So‘zlar</Link> bo‘limida yarating.</p>
      </Section>

      <Section title="AI qo‘llanma va sinov" hint="AI o‘qituvchi uchun yo‘riqnoma, oltin savollar va sifat sinovi. Nashr uchun majburiy.">
        <Link href={`/admin/darslar/${id}/ai`} className="text-sm underline">AI qo‘llanma va sinovni tahrirlash →</Link>
      </Section>

      <Section title={`Bosqichlar (${lesson.steps.length})`}>
        <StepEditor lessonId={id} locked={!editable}
          steps={lesson.steps.map((s) => ({ id: s.id, type: s.type as StepType, payload: s.payload }))}
          words={lesson.words.map((w) => ({ id: w.wordId, lemma: w.word.lemma, translation: w.word.translation }))} />
      </Section>

      {editable && (
        <Section title="Xavfli amallar">
          <ActionForm action={deleteLessonAction.bind(null, edition.id, id)} submit="Darsni o‘chirish" variant="danger" confirm="Dars va uning bosqichlari o‘chiriladi. Davom etasizmi?" />
        </Section>
      )}
    </div>
  );
}
