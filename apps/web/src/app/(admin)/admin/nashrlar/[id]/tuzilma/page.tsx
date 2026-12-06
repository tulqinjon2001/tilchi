import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@tilchi/db";
import { requireStaff } from "@/server/admin/guard";
import { isEditable, type Status } from "@/server/admin/status";
import { createChapterAction, createLessonAction, deleteChapterAction, updateChapterAction } from "@/server/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Field, Section, StatusBadge } from "@/components/admin/fields";
import { StructureEditor } from "@/components/admin/structure-editor";

export default async function StructurePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const edition = await prisma.bookEdition.findUnique({
    where: { id },
    include: {
      book: { select: { title: true } },
      chapters: { orderBy: { order: "asc" }, include: { lessons: { orderBy: { order: "asc" }, include: { _count: { select: { steps: true } } } } } },
    },
  });
  if (!edition) notFound();
  const locked = !isEditable(edition.status as Status);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href={`/admin/nashrlar/${id}`} className="text-sm underline">← {edition.book.title} · {edition.name}</Link>
        <div className="mt-1 flex items-center gap-3">
          <h1 className="text-2xl font-semibold">Tuzilma</h1>
          <StatusBadge status={edition.status} />
        </div>
        {locked
          ? <p className="text-sm text-amber-700">Nashr qilingan nashrni tahrirlab bo‘lmaydi, yangi versiya yarating.</p>
          : <p className="text-sm text-neutral-500">Boblar va darslarni sudrab yoki ↑ ↓ tugmalari bilan tartiblang. O‘zgarish darhol saqlanadi.</p>}
      </div>

      {/* key: remount with fresh data after chapters/lessons are added or removed */}
      <StructureEditor
        key={edition.chapters.map((c) => c.id + c.lessons.map((l) => l.id).join()).join("|")}
        editionId={id}
        locked={locked}
        chapters={edition.chapters.map((c) => ({ id: c.id, title: c.title }))}
        lessons={edition.chapters.flatMap((c) => c.lessons.map((l) => ({ id: l.id, title: l.title, slug: l.slug, steps: l._count.steps })))}
        initial={edition.chapters.map((c) => ({ chapterId: c.id, lessonIds: c.lessons.map((l) => l.id) }))}
      />

      {!locked && (
        <>
          <Section title="Bob qo‘shish">
            <ActionForm action={createChapterAction.bind(null, id)} submit="Bob qo‘shish">
              <Field label="Bob nomi" name="title" required />
            </ActionForm>
          </Section>

          {edition.chapters.map((c) => (
            <Section key={c.id} title={`Bob: ${c.title}`}>
              <details>
                <summary className="cursor-pointer text-sm">Dars qo‘shish</summary>
                <ActionForm action={createLessonAction.bind(null, id, c.id)} submit="Dars yaratish" className="mt-3 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Dars nomi" name="title" required />
                    <Field label="Slug" name="slug" required hint="kichik lotin harflari va tire, nashrda yagona" />
                    <Field label="Kitob sahifasi" name="pageRef" placeholder="12–15" />
                    <Field label="O‘tish bali (0–1)" name="passScore" type="number" defaultValue={0.7} />
                    <Field label="XP mukofoti" name="xpReward" type="number" defaultValue={20} />
                  </div>
                </ActionForm>
              </details>
              <details>
                <summary className="cursor-pointer text-sm">Bobni o‘zgartirish yoki o‘chirish</summary>
                <div className="mt-3 space-y-3">
                  <ActionForm action={updateChapterAction.bind(null, id, c.id)} submit="Nomni saqlash">
                    <Field label="Bob nomi" name="title" required defaultValue={c.title} />
                  </ActionForm>
                  <ActionForm action={deleteChapterAction.bind(null, id, c.id)} submit="Bobni o‘chirish" variant="danger"
                    confirm={`“${c.title}” va undagi ${c.lessons.length} ta dars o‘chiriladi. Davom etasizmi?`} className="" />
                </div>
              </details>
            </Section>
          ))}
        </>
      )}
    </div>
  );
}
