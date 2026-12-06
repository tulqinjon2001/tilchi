import { ActionForm } from "./action-form";
import { Field, LEVELS, SelectField } from "./fields";
import { UploadField } from "./upload-field";
import type { FormState } from "@/server/admin/actions";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;
type Book = {
  languageCode: string; slug: string; title: string; subtitle: string | null; description: string;
  coverUrl: string | null; levelFrom: string; levelTo: string; order: number;
};

export function BookForm({ action, book, languages, frozen }: {
  action: Action; book?: Book; languages: { code: string; name: string }[]; frozen?: boolean;
}) {
  return (
    <ActionForm action={action} submit={book ? "Saqlash" : "Kitob yaratish"}>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="Til" name="languageCode" required defaultValue={book?.languageCode} disabled={frozen}
          options={languages.map((l) => ({ value: l.code, label: l.name }))} />
        <Field label="Slug (URL)" name="slug" required defaultValue={book?.slug} disabled={frozen} hint="Masalan: english-starter. Nashrdan keyin o‘zgarmaydi." />
      </div>
      {/* Disabled controls aren't submitted, so frozen values are re-sent as hidden inputs. */}
      {frozen && book && (<><input type="hidden" name="languageCode" value={book.languageCode} /><input type="hidden" name="slug" value={book.slug} /></>)}
      <Field label="Nomi" name="title" required defaultValue={book?.title} />
      <Field label="Qisqa sarlavha" name="subtitle" defaultValue={book?.subtitle} />
      <Field label="Tavsif (o‘zbekcha)" name="description" required rows={4} defaultValue={book?.description} />
      <UploadField label="Muqova" name="coverUrl" kind="cover" defaultValue={book?.coverUrl} />
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectField label="Daraja: dan" name="levelFrom" required defaultValue={book?.levelFrom} options={LEVELS} />
        <SelectField label="Daraja: gacha" name="levelTo" required defaultValue={book?.levelTo} options={LEVELS} />
        <Field label="Tartib" name="order" type="number" defaultValue={book?.order ?? 0} />
      </div>
    </ActionForm>
  );
}
