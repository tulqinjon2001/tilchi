import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@tilchi/db";
import { requireStaff } from "@/server/admin/guard";
import { canAccess } from "@/server/admin/roles";
import { canTransition, isEditable, type Status } from "@/server/admin/status";
import { previewPublishIssues } from "@/server/admin/editions";
import {
  setEditionSourceAction, addLicenseAction, changeStatusAction, deleteEditionAction, deleteLicenseAction, newVersionAction, updateEditionAction, updateLicenseAction,
} from "@/server/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Field, Section, SelectField, StatusBadge, dateValue } from "@/components/admin/fields";
import { UploadField } from "@/components/admin/upload-field";

const STEPS: { to: Status; label: string }[] = [
  { to: "REVIEW", label: "Tekshiruvga yuborish" },
  { to: "DRAFT", label: "Qoralamaga qaytarish" },
  { to: "PUBLISHED", label: "Nashr qilish" },
  { to: "ARCHIVED", label: "Arxivlash" },
];

export default async function EditionPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireStaff();
  const role = (session.user as { role?: string }).role;
  const isAdmin = canAccess(role, "admin");
  const { id } = await params;

  const edition = await prisma.bookEdition.findUnique({
    where: { id },
    include: {
      book: { select: { id: true, title: true } },
      _count: { select: { chapters: true, enrollments: true } },
    },
  });
  if (!edition) notFound();

  // Licenses are admin-only data: editors never even load them.
  const licenses = isAdmin
    ? await prisma.contentLicense.findMany({ where: { editionId: id }, include: { holder: { select: { name: true } } }, orderBy: { grantedAt: "desc" } })
    : [];

  const status = edition.status as Status;
  const editable = isEditable(status);
  const issues = editable ? await previewPublishIssues(id) : null;
  const holders = isAdmin ? await prisma.rightsHolder.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }) : [];
  const holderOptions = holders.map((h) => ({ value: h.id, label: h.name }));

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href={`/admin/kitoblar/${edition.book.id}`} className="text-sm underline">← {edition.book.title}</Link>
        <div className="mt-1 flex items-center gap-3">
          <h1 className="text-2xl font-semibold">{edition.name} <span className="text-neutral-400">v{edition.version}</span></h1>
          <StatusBadge status={status} />
        </div>
        <p className="text-sm text-neutral-500">{edition._count.chapters} bob · {edition._count.enrollments} o‘quvchi</p>
      </div>

      <Section title="Holat va nashr shartlari">
        {issues && (issues.length === 0
          ? <p className="text-sm text-green-700">Barcha shartlar bajarilgan, nashr qilish mumkin.</p>
          : (
            <div>
              <p className="mb-1 text-sm font-medium">Nashr qilishdan oldin tuzatish kerak ({issues.length}):</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-red-700">{issues.map((i, k) => <li key={k}>{i.message}</li>)}</ul>
            </div>
          ))}
        <div className="flex flex-wrap gap-3">
          {STEPS.filter((s) => canTransition(status, s.to, role)).map((s) => (
            <ActionForm key={s.to} action={changeStatusAction.bind(null, id, s.to)} submit={s.label}
              variant={s.to === "PUBLISHED" ? "primary" : "plain"}
              confirm={s.to === "PUBLISHED" ? "Nashr foydalanuvchilarga ochiladi. Davom etasizmi?" : s.to === "ARCHIVED" ? "Arxivlansinmi?" : undefined} className="" />
          ))}
          {status === "PUBLISHED" && <ActionForm action={newVersionAction.bind(null, id)} submit="Yangi versiya yaratish" variant="plain" className="" />}
        </div>
        {status === "REVIEW" && !isAdmin && <p className="text-xs text-neutral-500">Nashr qilishni admin bajaradi.</p>}
      </Section>

      <Section title="Nashr ma’lumoti" hint={editable ? undefined : "Nashr qilingan nashrni tahrirlab bo‘lmaydi. O‘zgartirish uchun yangi versiya yarating."}>
        <ActionForm action={updateEditionAction.bind(null, id)} submit="Saqlash">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Nashr nomi" name="name" required defaultValue={edition.name} disabled={!editable} />
            <Field label="Yil" name="year" type="number" defaultValue={edition.year} disabled={!editable} />
            <Field label="ISBN" name="isbn" defaultValue={edition.isbn} disabled={!editable} />
          </div>
        </ActionForm>
      </Section>

      <Section title="Tuzilma" hint="Boblar, darslar va bosqichlar.">
        <Link href={`/admin/nashrlar/${id}/tuzilma`} className="text-sm underline">Boblar va darslarni tahrirlash →</Link>
      </Section>

      {isAdmin && (
        <Section title="Manba PDF (faqat admin ko‘radi)" hint="Kitobning asl PDF fayli. Foydalanuvchilarga ko‘rsatilmaydi.">
          <ActionForm action={setEditionSourceAction.bind(null, id)} submit="Saqlash">
            <UploadField label="PDF fayl" name="sourceFileUrl" kind="source" defaultValue={edition.sourceFileUrl} disabled={!editable} />
          </ActionForm>
          {edition.sourceFileUrl && editable && (
            <Link href={`/admin/nashrlar/${id}/import`} className="text-sm underline">PDF’dan dars tuzish →</Link>
          )}
        </Section>
      )}

      {isAdmin && (
        <Section title="Ruxsatlar (faqat admin ko‘radi)" hint="Foydalanuvchilarga hech qachon ko‘rsatilmaydi.">
          {licenses.length === 0 && <p className="text-sm text-red-700">Ruxsat kiritilmagan, nashr qilib bo‘lmaydi.</p>}
          {licenses.map((l) => (
            <details key={l.id} className="rounded border p-3">
              <summary className="cursor-pointer text-sm">
                {l.holder.name} · {l.scope} · {l.expiresAt ? `${dateValue(l.expiresAt)} gacha` : "muddatsiz"}
                {l.expiresAt && l.expiresAt < new Date() && <b className="ml-2 text-red-700">tugagan</b>}
              </summary>
              <div className="mt-3 space-y-3">
                <ActionForm action={updateLicenseAction.bind(null, l.id, id)} submit="Saqlash">
                  <LicenseFields holders={holderOptions} l={l} />
                </ActionForm>
                <ActionForm action={deleteLicenseAction.bind(null, l.id, id)} submit="O‘chirish" variant="danger" confirm="Ruxsat o‘chirilsinmi?" className="" />
              </div>
            </details>
          ))}
          <ActionForm action={addLicenseAction.bind(null, id)} submit="Ruxsat qo‘shish" variant="plain"><LicenseFields holders={holderOptions} /></ActionForm>
        </Section>
      )}

      {isAdmin && status === "DRAFT" && (
        <Section title="Xavfli amallar">
          <ActionForm action={deleteEditionAction.bind(null, id, edition.book.id)} submit="Nashrni o‘chirish" variant="danger" confirm="Nashr o‘chirilsinmi?" />
        </Section>
      )}
    </div>
  );
}

function LicenseFields({ holders, l }: {
  holders: { value: string; label: string }[];
  l?: { holderId: string; scope: string; grantedAt: Date; expiresAt: Date | null; documentUrl: string | null; notes: string | null };
}) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="Huquq egasi" name="holderId" required defaultValue={l?.holderId} options={holders} />
        <Field label="Qamrov" name="scope" required defaultValue={l?.scope} placeholder="matn, audio, rasm, AI uchun foydalanish" />
        <Field label="Berilgan sana" name="grantedAt" type="date" required defaultValue={dateValue(l?.grantedAt)} />
        <Field label="Tugash sanasi" name="expiresAt" type="date" defaultValue={dateValue(l?.expiresAt)} hint="Bo‘sh = muddatsiz" />
      </div>
      <UploadField label="Ruxsat hujjati (yopiq, faqat admin ko‘radi)" name="documentUrl" kind="license" defaultValue={l?.documentUrl} />
      <Field label="Izoh" name="notes" rows={2} defaultValue={l?.notes} />
    </>
  );
}
