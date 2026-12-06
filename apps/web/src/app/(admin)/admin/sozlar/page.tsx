import Link from "next/link";
import { prisma } from "@tilchi/db";
import { requireStaff } from "@/server/admin/guard";
import { listWords } from "@/server/admin/structure";
import { createWordAction } from "@/server/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Section } from "@/components/admin/fields";
import { WordFields } from "@/components/admin/word-fields";

export default async function WordsPage({ searchParams }: { searchParams: Promise<{ til?: string; q?: string; sahifa?: string }> }) {
  await requireStaff();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.sahifa) || 1);
  const [languages, { rows, total, pages }] = await Promise.all([
    prisma.language.findMany({ orderBy: { name: "asc" } }),
    listWords({ languageCode: sp.til || undefined, q: sp.q, page }),
  ]);
  const qs = (p: number) => `?${new URLSearchParams({ ...(sp.til ? { til: sp.til } : {}), ...(sp.q ? { q: sp.q } : {}), sahifa: String(p) })}`;

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-semibold">So‘zlar</h1>

      <form className="flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-sm"><span className="block font-medium">Til</span>
          <select name="til" defaultValue={sp.til ?? ""} className="rounded border px-3 py-2 text-sm">
            <option value="">Hammasi</option>
            {languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm"><span className="block font-medium">Qidirish</span>
          <input name="q" defaultValue={sp.q ?? ""} className="rounded border px-3 py-2 text-sm" />
        </label>
        <button className="rounded border px-4 py-2 text-sm">Qidirish</button>
      </form>

      <p className="text-sm text-neutral-500">{total} ta so‘z</p>
      <table className="w-full text-left text-sm">
        <thead><tr className="border-b text-neutral-500"><th className="py-1">So‘z</th><th>Turkum</th><th>Til</th><th>Tarjima</th></tr></thead>
        <tbody>
          {rows.map((w) => (
            <tr key={w.id} className="border-b">
              <td className="py-1.5"><Link href={`/admin/sozlar/${w.id}`} className="underline">{w.lemma}</Link></td>
              <td>{w.pos}</td><td>{w.languageCode}</td><td>{w.translation}</td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={4} className="py-4 text-neutral-500">Hech narsa topilmadi.</td></tr>}
        </tbody>
      </table>
      {pages > 1 && (
        <nav className="flex items-center gap-3 text-sm">
          {page > 1 && <Link href={qs(page - 1)} className="underline">← Oldingi</Link>}
          <span>{page} / {pages}</span>
          {page < pages && <Link href={qs(page + 1)} className="underline">Keyingi →</Link>}
        </nav>
      )}

      <Section title="Yangi so‘z">
        <ActionForm action={createWordAction} submit="So‘z qo‘shish">
          <WordFields languages={languages.map((l) => ({ value: l.code, label: l.name }))} defaultLanguage={sp.til} />
        </ActionForm>
      </Section>
    </div>
  );
}
