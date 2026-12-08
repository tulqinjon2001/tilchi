import Link from "next/link";
import { prisma } from "@tilchi/db";
import { requireStaff } from "@/server/admin/guard";
import { deletePlacementAction, savePlacementAction } from "@/server/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Field, Section, SelectField } from "@/components/admin/fields";
import { BLOCK_SIZE, PLACEMENT_LEVELS } from "@/lib/placement";

const TEMPLATES = {
  choice: { kind: "choice", prompt: "Savol matni", options: ["Variant A", "Variant B", "Variant C"], answer: [0] },
  fill: { kind: "fill", prompt: "I ___ a student.", answers: ["am"] },
  order: { kind: "order", tokens: ["am", "I", "student", "a"], answer: ["I", "am", "a", "student"] },
  match: { kind: "match", left: ["one", "two"], right: ["ikki", "bir"], pairs: [[0, 1], [1, 0]] },
  translate: { kind: "translate", prompt: "salom", direction: "uz-target", answers: ["hello"] },
  dictation: { kind: "dictation", audioUrl: "https://…/audio.mp3", answers: ["hello"] },
};
const SKILLS = [{ value: "grammar", label: "Grammatika" }, { value: "vocab", label: "Lug‘at" }, { value: "listening", label: "Tinglash" }];
const LEVEL_OPTIONS = PLACEMENT_LEVELS.map((v) => ({ value: v, label: v }));
const json = (v: unknown) => JSON.stringify(v, null, 2);

export default async function PlacementAdminPage({ searchParams }: { searchParams: Promise<{ til?: string; tur?: string }> }) {
  await requireStaff();
  const { til, tur } = await searchParams;
  const languages = await prisma.language.findMany({ orderBy: { code: "asc" } });
  const code = languages.find((l) => l.code === til)?.code ?? languages[0]?.code;
  const kind = tur && tur in TEMPLATES ? (tur as keyof typeof TEMPLATES) : "choice";
  const questions = code
    ? await prisma.placementQuestion.findMany({ where: { languageCode: code }, orderBy: [{ level: "asc" }, { id: "asc" }] })
    : [];

  const form = (q?: (typeof questions)[number]) => (
    <>
      <input type="hidden" name="languageCode" value={code} />
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="Daraja" name="level" options={LEVEL_OPTIONS} defaultValue={q?.level} required />
        <SelectField label="Ko‘nikma" name="skill" options={SKILLS} defaultValue={q?.skill} required />
      </div>
      <Field label="Savol (JSON)" name="payload" rows={9} required defaultValue={json(q?.payload ?? TEMPLATES[kind])} />
    </>
  );

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Daraja testi savollari</h1>
      <nav aria-label="Til" className="flex flex-wrap gap-3 text-sm">
        {languages.map((l) => (
          <Link key={l.code} href={`?til=${l.code}`} aria-current={l.code === code ? "page" : undefined}
            className={l.code === code ? "font-semibold underline" : "text-neutral-600 hover:underline"}>{l.name}</Link>
        ))}
      </nav>

      <p className="text-sm text-neutral-600">
        Test har darajadan {BLOCK_SIZE} tagacha savol beradi. Qayta topshirganda savollar almashishi uchun ko‘proq qo‘shing.
      </p>
      <ul className="flex flex-wrap gap-2 text-sm">
        {PLACEMENT_LEVELS.map((level) => {
          const n = questions.filter((q) => q.level === level).length;
          return (
            <li key={level} className={`rounded-full px-3 py-1 ${n < BLOCK_SIZE ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-800"}`}>
              {level}: {n} ta{n < BLOCK_SIZE && ` (kamida ${BLOCK_SIZE})`}
            </li>
          );
        })}
      </ul>

      <Section title="Savollar" hint={`${questions.length} ta`}>
        {questions.map((q) => (
          <details key={q.id} className="rounded border p-3">
            <summary className="cursor-pointer text-sm">
              <b>{q.level}</b> · {SKILLS.find((s) => s.value === q.skill)?.label ?? q.skill} ·{" "}
              {(q.payload as { prompt?: string }).prompt ?? (q.payload as { kind?: string }).kind}
            </summary>
            <div className="mt-3 space-y-3">
              <ActionForm action={savePlacementAction.bind(null, q.id)} submit="Saqlash">{form(q)}</ActionForm>
              <ActionForm action={deletePlacementAction.bind(null, q.id)} submit="O‘chirish" variant="danger" confirm="Savol o‘chirilsinmi?" />
            </div>
          </details>
        ))}
      </Section>

      {code && (
        <Section title="Yangi savol" hint="Savol turini tanlang, keyin namunani o‘zgartiring.">
          <nav aria-label="Savol turi" className="flex flex-wrap gap-3 text-sm">
            {Object.keys(TEMPLATES).map((k) => (
              <Link key={k} href={`?til=${code}&tur=${k}`} scroll={false} aria-current={k === kind ? "page" : undefined}
                className={k === kind ? "font-semibold underline" : "text-neutral-600 hover:underline"}>{k}</Link>
            ))}
          </nav>
          <ActionForm key={`${code}-${kind}`} action={savePlacementAction.bind(null, null)} submit="Qo‘shish" variant="plain">{form()}</ActionForm>
        </Section>
      )}
    </div>
  );
}
