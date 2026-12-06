import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@tilchi/db";
import { requireAdmin } from "@/server/admin/guard";
import { deleteHolderAction, updateHolderAction } from "@/server/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { HolderFields } from "@/components/admin/holder-fields";
import { Section } from "@/components/admin/fields";

export default async function HolderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const h = await prisma.rightsHolder.findUnique({ where: { id } });
  if (!h) notFound();
  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/admin/huquq-egalari" className="text-sm underline">← Huquq egalari</Link>
      <h1 className="text-2xl font-semibold">{h.name}</h1>
      <Section title="Ma’lumot"><ActionForm action={updateHolderAction.bind(null, id)} submit="Saqlash"><HolderFields h={h} /></ActionForm></Section>
      <Section title="Xavfli amallar">
        <ActionForm action={deleteHolderAction.bind(null, id)} submit="O‘chirish" variant="danger" confirm="O‘chirilsinmi?" />
        <p className="text-xs text-neutral-500">Kitob yoki ruxsatga bog‘langan huquq egasini o‘chirib bo‘lmaydi.</p>
      </Section>
    </div>
  );
}
