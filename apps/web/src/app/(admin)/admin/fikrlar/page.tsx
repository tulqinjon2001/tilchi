import { markFeedbackAction } from "@/server/admin/actions";
import { requireAdmin } from "@/server/admin/guard";
import { listFeedback } from "@/server/feedback";
import { ActionForm } from "@/components/admin/action-form";

export default async function FeedbackPage() {
  await requireAdmin();
  const items = await listFeedback();
  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Fikrlar</h1>
        <p className="text-sm text-neutral-500">O‘quvchi va ota-onalar profil sahifasidan yuborganlari. Kim yuborgani ko‘rsatilmaydi.</p>
      </div>
      {items.length === 0 && <p className="text-sm text-neutral-500">Hali fikr yo‘q.</p>}
      {items.map((f) => (
        <article key={f.id} className={`space-y-2 rounded-lg border p-4 ${f.handledAt ? "opacity-60" : ""}`}>
          <p className="text-xs text-neutral-500">{f.createdAt.toLocaleString("ru-RU", { timeZone: "Asia/Tashkent" })}</p>
          <p className="whitespace-pre-wrap break-words text-sm">{f.message}</p>
          <ActionForm action={markFeedbackAction.bind(null, f.id, !f.handledAt)} submit={f.handledAt ? "Ko‘rilmagan deb belgilash" : "Ko‘rildi"} variant="plain" className="" />
        </article>
      ))}
    </div>
  );
}
