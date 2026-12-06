import Link from "next/link";
import { prisma } from "@tilchi/db";
import { requireAdmin } from "@/server/admin/guard";
import { createHolderAction } from "@/server/admin/actions";
import { HolderFields } from "@/components/admin/holder-fields";
import { ActionForm } from "@/components/admin/action-form";
import { Section } from "@/components/admin/fields";

const TYPE: Record<string, string> = { AUTHOR: "Muallif", PUBLISHER: "Nashriyot", ORGANIZATION: "Tashkilot" };

export default async function HoldersPage() {
  await requireAdmin();
  const holders = await prisma.rightsHolder.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { books: true, licenses: true } } } });
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Huquq egalari</h1>
      <ul className="divide-y rounded-lg border">
        {holders.map((h) => (
          <li key={h.id} className="flex items-center justify-between p-3 text-sm">
            <Link href={`/admin/huquq-egalari/${h.id}`} className="font-medium underline">{h.name}</Link>
            <span className="text-neutral-500">{TYPE[h.type]} · {h._count.books} kitob</span>
          </li>
        ))}
        {holders.length === 0 && <li className="p-3 text-sm text-neutral-500">Hali yo‘q.</li>}
      </ul>
      <Section title="Yangi huquq egasi">
        <ActionForm action={createHolderAction} submit="Yaratish"><HolderFields /></ActionForm>
      </Section>
    </div>
  );
}
