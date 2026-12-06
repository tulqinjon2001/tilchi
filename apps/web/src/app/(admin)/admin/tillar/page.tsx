import { prisma } from "@tilchi/db";
import { requireAdmin } from "@/server/admin/guard";
import { saveLanguageAction } from "@/server/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Check, Field, Section } from "@/components/admin/fields";

export default async function LanguagesPage() {
  await requireAdmin();
  const languages = await prisma.language.findMany({ orderBy: { code: "asc" }, include: { _count: { select: { books: true } } } });
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Tillar</h1>
      {languages.map((l) => (
        <Section key={l.code} title={`${l.name} (${l.code})`} hint={`${l._count.books} kitob`}>
          <ActionForm action={saveLanguageAction} submit="Saqlash">
            <input type="hidden" name="code" value={l.code} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nomi" name="name" required defaultValue={l.name} />
              <Field label="TTS ovozi" name="ttsVoice" defaultValue={l.ttsVoice} placeholder="en-US" />
            </div>
            <Check label="Faol (foydalanuvchilarga ochiq)" name="isActive" defaultChecked={l.isActive} />
          </ActionForm>
        </Section>
      ))}
      <Section title="Yangi til" hint="Yangi til qo‘shish kod emas, kontent ishi. Faollashtirishdan oldin kitob tayyor bo‘lsin.">
        <ActionForm action={saveLanguageAction} submit="Qo‘shish" variant="plain">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Kod" name="code" required placeholder="de" />
            <Field label="Nomi" name="name" required placeholder="Nemis tili" />
            <Field label="TTS ovozi" name="ttsVoice" placeholder="de-DE" />
          </div>
          <Check label="Faol" name="isActive" />
        </ActionForm>
      </Section>
    </div>
  );
}
