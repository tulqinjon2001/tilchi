import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@tilchi/db";
import { importLessonAction } from "@/server/admin/actions";
import { requireAdmin } from "@/server/admin/guard";
import { MAX_PAGES } from "@/server/admin/pdf-pages";
import { isEditable, type Status } from "@/server/admin/status";
import { ActionForm } from "@/components/admin/action-form";
import { Field, Section, SelectField } from "@/components/admin/fields";

/** Reading the pages takes about a minute; hosting platforms cut requests off much earlier by default. */
export const maxDuration = 300;

type Search = { dars?: string; yangi?: string; tashlandi?: string; bor?: string };

export default async function ImportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  await requireAdmin();
  const { id } = await params;
  const done = await searchParams;
  const edition = await prisma.bookEdition.findUnique({
    where: { id },
    include: { book: { select: { title: true } }, chapters: { orderBy: { order: "asc" }, select: { id: true, title: true } } },
  });
  if (!edition) notFound();
  const lesson = done.dars
    ? await prisma.lesson.findFirst({ where: { id: done.dars, chapter: { editionId: id } }, select: { id: true, title: true, _count: { select: { steps: true } } } })
    : null;

  const blocked = !isEditable(edition.status as Status)
    ? "Nashr qilingan nashrni tahrirlab bo‘lmaydi, yangi versiya yarating."
    : !edition.sourceFileUrl
      ? "Avval nashr sahifasida manba PDF yuklab, “Saqlash”ni bosing."
      : null;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href={`/admin/nashrlar/${id}`} className="text-sm underline">← {edition.book.title} · {edition.name}</Link>
        <h1 className="mt-1 text-2xl font-semibold">PDF’dan dars tuzish</h1>
      </div>

      {lesson && (
        <div role="status" className="space-y-1 rounded-lg border border-green-300 bg-green-50 p-4 text-sm">
          <p className="font-semibold">“{lesson.title}” qoralamasi tayyor: {lesson._count.steps} ta bosqich, {Number(done.yangi) || 0} ta yangi so‘z.</p>
          {done.bor && <p>Lug‘atda bor edi (tarjimasini tekshiring): {done.bor}</p>}
          {Number(done.tashlandi) > 0 && <p>Yaroqsiz bo‘lgani uchun {Number(done.tashlandi)} ta mashq yoki savol tashlab yuborildi.</p>}
          <Link href={`/admin/darslar/${lesson.id}`} className="font-semibold underline">Darsni tekshirish va tuzatish →</Link>
        </div>
      )}

      {blocked ? (
        <p className="text-sm text-amber-700">{blocked}</p>
      ) : edition.chapters.length === 0 ? (
        <p className="text-sm text-amber-700">
          Avval bob qo‘shing: <Link href={`/admin/nashrlar/${id}/tuzilma`} className="underline">Tuzilma →</Link>
        </p>
      ) : (
        <Section title="Bitta dars sahifalari" hint="Sahifa raqami PDF ko‘ruvchidagi raqam (kitobda bosilgan raqamdan farq qilishi mumkin).">
          <ul className="list-disc space-y-1 pl-5 text-sm text-neutral-600">
            <li>Faqat tanlangan sahifalar Google’ning Gemini xizmatiga yuboriladi.</li>
            <li>Natija qoralama: matn, tarjima va javoblarni albatta tekshiring. Audio va rasmlar olinmaydi.</li>
            <li>1–2 daqiqa davom etadi, sahifani yopmang.</li>
          </ul>
          <ActionForm action={importLessonAction.bind(null, id)} submit="Darsni tuzish">
            <SelectField label="Bob" name="chapterId" required defaultValue={edition.chapters.length === 1 ? edition.chapters[0]!.id : undefined}
              options={edition.chapters.map((c) => ({ value: c.id, label: c.title }))} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Birinchi sahifa" name="from" type="number" required />
              <Field label="Oxirgi sahifa" name="to" type="number" required hint={`ko‘pi bilan ${MAX_PAGES} sahifa`} />
            </div>
          </ActionForm>
        </Section>
      )}
    </div>
  );
}
