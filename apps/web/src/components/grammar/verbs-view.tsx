"use client";
import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { plain } from "@tilchi/lang-ru/drill";
import { VERB_RULES } from "@tilchi/lang-ru/rules";
import { ASPECT_LABEL, future, GENDERS, GENDER_TO_PERSON, group, GROUP_LABEL, PERSONS, present, uzPast, uzPresent, VERBS, type Group, type Verb } from "@tilchi/lang-ru/verbs";
import { SpeakButton } from "@/components/player/audio";
import { Stressed } from "@/components/player/stressed";
import { Head, Pill } from "./parts";
import { Fold, FormTable, Rules } from "./rules";

const GROUPS: (Group | "all")[] = ["all", "1", "2", "irr"];

export function VerbsView() {
  const t = useTranslations("grammar");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Group | "all">("all");
  const q = query.trim().toLowerCase().replace(/['’‘`]/g, "ʻ");
  const list = VERBS.filter((v) => (filter === "all" || group(v) === filter) && (!q || plain(v.inf).includes(q) || v.uz.toLowerCase().includes(q)));

  return (
    <div className="space-y-5">
      <Head title={t("verbs")} hint={t("verbsDrillHint")} back={t("title")} action={t("start")} href="/ru/mashq?tur=fel" />
      <Rules rules={VERB_RULES} />
      <input type="search" className="field" placeholder={t("searchVerb")} aria-label={t("searchVerb")} value={query} onChange={(e) => setQuery(e.target.value)} />
      <div role="group" aria-label={t("filter")} className="flex flex-wrap gap-2">
        {GROUPS.map((g) => <Pill key={g} on={filter === g} onClick={() => setFilter(g)}>{g === "all" ? t("all") : GROUP_LABEL[g]}</Pill>)}
      </div>
      {!list.length && <p className="card p-5 text-fg-muted">{t("noMatch")}</p>}
      <ul className={list.length ? "card divide-y divide-line" : "hidden"}>
        {list.map((v) => <li key={v.id}><VerbRow v={v} /></li>)}
      </ul>
    </div>
  );
}

function VerbRow({ v }: { v: Verb }) {
  const t = useTranslations("grammar");
  const [open, setOpen] = useState(false);
  return (
    <details className="group" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1"><span lang="ru" className="text-lesson font-extrabold"><Stressed text={v.inf} /></span> <span className="text-fg-muted">— {v.uz}</span></span>
        <Fold />
      </summary>
      {open && <VerbTables v={v} startLabel={t("drillVerb")} />}
    </details>
  );
}

function VerbTables({ v, startLabel }: { v: Verb; startLabel: string }) {
  const t = useTranslations("grammar");
  const head = [t("person"), t("form"), t("meaning")];
  const byPerson = (forms: readonly string[]) => forms.map((f, i) => [PERSONS[i]!.ru, f, `${PERSONS[i]!.uz} ${uzPresent(v.stem, i)}`]);
  const now = present(v);
  return (
    <div className="space-y-5 px-4 pb-5">
      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <SpeakButton text={plain(v.inf)} lang="ru" />
        <span className="rounded-full bg-primary-soft px-3 py-1 text-primary-soft-fg">{GROUP_LABEL[group(v)]}</span>
        <span className="rounded-full bg-info-soft px-3 py-1 text-info-soft-fg">{ASPECT_LABEL[v.aspect]}</span>
        {v.pair && <span className="text-fg-muted">{t("pair")}: <Stressed text={v.pair} /></span>}
      </div>
      {v.note && <p className="rounded-card bg-accent-soft p-3.5 text-sm font-semibold text-accent-text"><Stressed text={v.note} /></p>}
      <div className="grid gap-6 lg:grid-cols-2">
        {now ? <FormTable caption={t("present")} head={head} rows={byPerson(now)} />
          : <div><p className="font-extrabold">{t("present")}</p><p className="mt-1 text-fg-muted">{t(v.noPresent ? "noPresentByt" : "noPresent")}</p></div>}
        <FormTable caption={t("past")} head={head} rows={v.past.map((f, i) => [`${GENDERS[i]!.ru} (${GENDERS[i]!.label})`, f, `${PERSONS[GENDER_TO_PERSON[i]!]!.uz} ${uzPast(v.stem, GENDER_TO_PERSON[i]!)}`])} />
        <FormTable caption={t("future")} head={head} rows={byPerson(future(v))} />
        {v.imp && <FormTable caption={t("imperative")} head={head} rows={[["ты", v.imp[0], `${v.stem}!`], ["вы", v.imp[1], `${v.stem}${/[aeiou]$/i.test(v.stem) ? "ng" : "ing"}!`]]} />}
      </div>
      <Link href={`/ru/mashq?tur=fel&soz=${v.id}`} className="btn btn-secondary w-full sm:w-auto">{startLabel}</Link>
    </div>
  );
}
