import Link from "next/link";
import { prisma } from "@tilchi/db";
import { requireStaff } from "@/server/admin/guard";
import { canAccess } from "@/server/admin/roles";
import { expiringLicenses } from "@/server/admin/catalog-admin";
import { StatusBadge } from "@/components/admin/fields";

export default async function AdminHome() {
  const session = await requireStaff();
  const isAdmin = canAccess((session.user as { role?: string }).role, "admin");
  const [books, expiring] = await Promise.all([
    prisma.book.findMany({
      orderBy: [{ languageCode: "asc" }, { order: "asc" }, { title: "asc" }],
      include: { language: { select: { name: true } }, editions: { select: { id: true, name: true, status: true, version: true }, orderBy: { version: "asc" } } },
    }),
    isAdmin ? expiringLicenses() : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Kitoblar</h1>
        <Link href="/admin/kitoblar/yangi" className="rounded bg-[#065e67] px-4 py-2 text-sm text-white">Yangi kitob</Link>
      </div>

      {expiring.length > 0 && (
        <div role="alert" className="space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
          <p className="font-medium">Ruxsat muddati tugayapti</p>
          <ul className="list-disc pl-5">
            {expiring.map((l) => (
              <li key={l.id}>
                <Link href={`/admin/nashrlar/${l.editionId}`} className="underline">{l.book} ({l.edition})</Link>, {l.holder}:{" "}
                {l.expired ? <b className="text-red-700">muddati tugagan</b> : <>{l.daysLeft} kun qoldi</>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {books.length === 0 ? (
        <p className="text-neutral-600">Hali kitob yo‘q. “Yangi kitob” tugmasi bilan boshlang.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-50 text-neutral-600">
              <tr><th className="p-3">Kitob</th><th className="p-3">Til</th><th className="p-3">Daraja</th><th className="p-3">Holat</th><th className="p-3">Nashrlar</th></tr>
            </thead>
            <tbody>
              {books.map((b) => (
                <tr key={b.id} className="border-t">
                  <td className="p-3"><Link href={`/admin/kitoblar/${b.id}`} className="font-medium underline">{b.title}</Link></td>
                  <td className="p-3">{b.language.name}</td>
                  <td className="p-3">{b.levelFrom}–{b.levelTo}</td>
                  <td className="p-3"><StatusBadge status={b.status} /></td>
                  <td className="space-x-2 p-3">
                    {b.editions.map((e) => (
                      <Link key={e.id} href={`/admin/nashrlar/${e.id}`} className="inline-flex items-center gap-1 underline">
                        {e.name} v{e.version} <StatusBadge status={e.status} />
                      </Link>
                    ))}
                    {b.editions.length === 0 && <span className="text-neutral-400">yo‘q</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
