import { Field, SelectField } from "./fields";
import { UploadField } from "./upload-field";
import { POS } from "@/server/admin/schemas";

const POS_LABEL: Record<string, string> = {
  noun: "ot", verb: "fe’l", adj: "sifat", adv: "ravish", pron: "olmosh", prep: "predlog",
  conj: "bog‘lovchi", interj: "undov", part: "yuklama", num: "son", phrase: "ibora",
};

export function WordFields({ languages, w, defaultLanguage, lockIdentity }: {
  languages: { value: string; label: string }[]; defaultLanguage?: string; lockIdentity?: boolean;
  w?: { languageCode: string; lemma: string; pos: string | null; translation: string; example: string | null; audioUrl: string | null };
}) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectField label="Til" name="languageCode" required options={languages} defaultValue={w?.languageCode ?? defaultLanguage} disabled={lockIdentity} />
        <Field label="So‘z (lemma)" name="lemma" required defaultValue={w?.lemma} disabled={lockIdentity} />
        <SelectField label="Turkum" name="pos" required options={POS.map((p) => ({ value: p, label: POS_LABEL[p] ?? p }))} defaultValue={w?.pos ?? undefined} disabled={lockIdentity} />
      </div>
      <Field label="Tarjima (o‘zbekcha)" name="translation" required defaultValue={w?.translation} />
      <Field label="Misol" name="example" defaultValue={w?.example} />
      <UploadField label="Talaffuz audiosi" name="audioUrl" kind="audio" defaultValue={w?.audioUrl} />
    </>
  );
}
