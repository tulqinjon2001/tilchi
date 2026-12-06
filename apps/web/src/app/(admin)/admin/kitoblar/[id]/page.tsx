import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@tilchi/db";
import { requireStaff } from "@/server/admin/guard";
import { canAccess } from "@/server/admin/roles";
import {
  addContributorAction, createEditionAction, deleteBookAction, removeContributorAction, updateBookAction,
} from "@/server/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { BookForm } from "@/components/admin/book-form";
import { Field, Section, SelectField, StatusBadge } from "@/components/admin/fields";
import { CONTRIBUTOR_ROLES } from "@/server/admin/schemas";

const ROLE_LABEL: Record<string, string> = {
  AUTHOR: "Muallif", CO_AUTHOR: "Hammuallif", PUBLISHER: "Nashriyot", RIGHTS_HOLDER: "Huquq egasi", ILLUSTRATOR: "Rassom", NARRATOR: "Diktor",
};

export default async function BookPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireStaff();
  const isAdmin = canAccess((session.user as { role?: string }).role, "admin");
  const { id } = await params;
  const [book, languages, holders] = await Promise.all([
    prisma.book.findUnique({
      where: { id },
      include: {
        contributors: { include: { holder: true }, orderBy: [{ order: "asc" }] },
        editions: { orderBy: { version: "asc" } },
      },
    }),
    prisma.language.findMany({ orderBy: { name: "asc" }, select: { code: true, name: true } }),
    prisma.rightsHolder.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, type: true } }),
  ]);
  if (!book) notFound();
  const frozen = book.editions.some((e) => e.status === "PUBLISHED" || e.status === "ARCHIVED");

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold">{book.title}</h1> <StatusBadge status={book.status} />
      </div>

      <Section title="Kitob ma’lumoti"><BookForm action={updateBookAction.bind(null, book.id)} book={book} languages={languages} frozen={frozen} /></Section>

      <Section title="Kitob egasi" hint="Katalog va kitob sahifasida ko‘rinadi: muallif, nashriyot va huquq egasi.">
        {book.contributors.length === 0 && <p className="text-sm text-neutral-500">Hali hech kim qo‘shilmagan.</p>}
        <ul className="divide-y">
          {book.contributors.map((c) => (
            <li key={`${c.holderId}-${c.role}`} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span><b>{ROLE_LABEL[c.role]}</b>: {c.holder.name}</span>
              <ActionForm action={removeContributorAction.bind(null, book.id, c.holderId, c.role)} submit="Olib tashlash" variant="plain" confirm="Olib tashlansinmi?" className="" />
            </li>
          ))}
        </ul>
        <ActionForm action={addContributorAction.bind(null, book.id)} submit="Qo‘shish" variant="plain">
          <div className="grid gap-3 sm:grid-cols-3">
            <SelectField label="Huquq egasi" name="holderId" required options={holders.map((h) => ({ value: h.id, label: h.name }))} />
            <SelectField label="Roli" name="role" required options={CONTRIBUTOR_ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r]! }))} />
            <Field label="Tartib" name="order" type="number" defaultValue={0} />
          </div>
          {holders.length === 0 && isAdmin && <p className="text-sm"><Link href="/admin/huquq-egalari" className="underline">Huquq egasi yarating</Link></p>}
        </ActionForm>
      </Section>

      <Section title="Nashrlar">
        <ul className="space-y-1 text-sm">
          {book.editions.map((e) => (
            <li key={e.id} className="flex items-center gap-2">
              <Link href={`/admin/nashrlar/${e.id}`} className="underline">{e.name} (v{e.version})</Link> <StatusBadge status={e.status} />
            </li>
          ))}
          {book.editions.length === 0 && <li className="text-neutral-500">Hali nashr yo‘q.</li>}
        </ul>
        <ActionForm action={createEditionAction.bind(null, book.id)} submit="Nashr yaratish" variant="plain">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Nashr nomi" name="name" required placeholder="2-nashr" />
            <Field label="Yil" name="year" type="number" />
            <Field label="ISBN" name="isbn" />
          </div>
        </ActionForm>
      </Section>

      {isAdmin && (
        <Section title="Xavfli amallar">
          <ActionForm action={deleteBookAction.bind(null, book.id)} submit="Kitobni o‘chirish" variant="danger" confirm={`“${book.title}” o‘chirilsinmi?`} />
          <p className="text-xs text-neutral-500">Faqat qoralama va o‘quvchisiz kitobni o‘chirish mumkin.</p>
        </Section>
      )}
    </div>
  );
}
