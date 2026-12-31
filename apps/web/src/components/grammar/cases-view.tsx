"use client";
import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { adjectivesFor, adjForm, CASES, GENDER_LABEL, NOUNS, nounForm, type Gender, type Noun } from "@tilchi/lang-ru/cases";
import { plain } from "@tilchi/lang-ru/drill";
import { CASE_RULES } from "@tilchi/lang-ru/rules";
import { SpeakButton } from "@/components/player/audio";
import { Stressed } from "@/components/player/stressed";
import { Head, Pill } from "./parts";
import { Fold, FormTable, Rules } from "./rules";

const GENDERS: (Gender | "all")[] = ["all", "m", "f", "n"];

export function CasesView() {
  const t = useTranslations("grammar");
  const [filter, setFilter] = useState<Gender | "all">("all");
  return (
    <div className="space-y-5">
      <Head title={t("cases")} hint={t("casesDrillHint")} back={t("title")} action={t("start")} href="/ru/mashq?tur=kelishik" />
      <section aria-label={t("sixCases")} className="card divide-y divide-line">
        {CASES.map((c) => (
          <details key={c.id} className="group p-4">
            <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold">{c.uz}</span>
                <span className="block text-sm text-fg-muted"><Stressed text={`${c.ru} · ${c.q}`} /></span>
              </span>
              <Fold />
            </summary>
            <div className="mt-2 space-y-2">
              <p className="font-semibold">{c.uzQ}</p>
              <p className="text-fg-muted"><Stressed text={c.use} /></p>
              <p className="text-fg-muted"><Stressed text={c.rule} /></p>
            </div>
          </details>
        ))}
      </section>
      <Rules rules={CASE_RULES} />
      <h2 className="text-title font-black">{t("nouns")}</h2>
      <div role="group" aria-label={t("filter")} className="flex flex-wrap gap-2">
        {GENDERS.map((g) => <Pill key={g} on={filter === g} onClick={() => setFilter(g)}>{g === "all" ? t("all") : GENDER_LABEL[g]}</Pill>)}
      </div>
      <ul className="card divide-y divide-line">
        {NOUNS.filter((n) => filter === "all" || n.gender === filter).map((n) => <li key={n.id}><NounRow n={n} /></li>)}
      </ul>
    </div>
  );
}

function NounRow({ n }: { n: Noun }) {
  const t = useTranslations("grammar");
  const [open, setOpen] = useState(false);
  const adj = adjectivesFor(n)[0]!;
  return (
    <details className="group" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1"><span lang="ru" className="text-lesson font-extrabold"><Stressed text={n.sg[0]!} /></span> <span className="text-fg-muted">— {n.uz}</span></span>
        <Fold />
      </summary>
      {open && (
        <div className="space-y-4 px-4 pb-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <SpeakButton text={plain(n.sg[0]!)} lang="ru" />
            <span className="rounded-full bg-primary-soft px-3 py-1 text-primary-soft-fg">{GENDER_LABEL[n.gender]}</span>
          </div>
          {n.note && <p className="rounded-card bg-accent-soft p-3.5 text-sm font-semibold text-accent-text"><Stressed text={n.note} /></p>}
          <FormTable head={[t("case"), t("singular"), t("plural")]} rows={CASES.map((c) => [c.short, nounForm(n, "sg", c.id), nounForm(n, "pl", c.id)])} />
          <FormTable caption={t("withAdjective")} head={[t("case"), t("singular"), t("plural")]}
            rows={CASES.map((c) => [c.short, `${adjForm(adj, n.gender, c.id, n.animate)} ${nounForm(n, "sg", c.id)}`, `${adjForm(adj, "pl", c.id, n.animate)} ${nounForm(n, "pl", c.id)}`])} />
          <Link href={`/ru/mashq?tur=kelishik&soz=${n.id}`} className="btn btn-secondary w-full sm:w-auto">{t("drillNoun")}</Link>
        </div>
      )}
    </details>
  );
}
