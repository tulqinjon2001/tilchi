import { Field, SelectField } from "./fields";

type H = { name: string; type: string; bio: string | null; websiteUrl: string | null; logoUrl: string | null; country: string | null };

export function HolderFields({ h }: { h?: H }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nomi" name="name" required defaultValue={h?.name} />
        <SelectField label="Turi" name="type" required defaultValue={h?.type}
          options={[{ value: "AUTHOR", label: "Muallif" }, { value: "PUBLISHER", label: "Nashriyot" }, { value: "ORGANIZATION", label: "Tashkilot" }]} />
      </div>
      <Field label="Qisqa tavsif (bio, o‘zbekcha)" name="bio" rows={3} defaultValue={h?.bio} hint="Kitob sahifasida ko‘rinadi. Nashr qilish uchun majburiy." />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Sayt havolasi" name="websiteUrl" type="url" defaultValue={h?.websiteUrl} />
        <Field label="Logotip" name="logoUrl" defaultValue={h?.logoUrl} />
        <Field label="Mamlakat" name="country" defaultValue={h?.country} placeholder="UZ" />
      </div>
    </>
  );
}
