"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { icons } from "@/components/icons";
import { CountUp } from "@/components/motion/count-up";
import { stagger } from "@/lib/stagger";
import { dayOf } from "@/lib/day";
import { dayLabel, lastDays } from "@/lib/stats";
import { useLearningData } from "@/lib/use-learning-data";
import { wordStatus } from "@/lib/vocab/list";
import { ActivityChart } from "./activity-chart";
import { WeakTopics } from "./weak-topics";

const CHART_DAYS = 14;

export function ProgressView({ lang, profileId, goal }: { lang: string; profileId: string; goal: number }) {
  const t = useTranslations("progress");
  const data = useLearningData(profileId, lang);
  if (!data) return <p role="status" className="text-fg-muted">{t("loading")}</p>;

  const { learner, books, cards, achievements } = data;
  const known = cards.filter((c) => wordStatus(c) === "known").length;
  const lessons = books.reduce((n, b) => n + b.done, 0);
  const unlocked = new Map(achievements.unlocked.filter((u) => u.learnerId === learner?.id).map((u) => [u.code, u.unlockedAt]));
  // Earned first, then the rest in catalog order.
  const badges = [...achievements.catalog].sort((a, b) => Number(unlocked.has(b.code)) - Number(unlocked.has(a.code)));

  const tiles = [
    { label: t("xp"), value: learner?.xpTotal ?? 0 },
    { label: t("streak"), value: learner?.streakDays ?? 0, note: t("freeze", { n: learner?.streakFreeze ?? 0 }) },
    { label: t("lessons"), value: lessons },
    { label: t("words"), value: known, note: t("ofWords", { n: cards.length }) },
  ];

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-[1.75rem] leading-tight font-black">{t("title")}</h1>
        <Link href="/profil" className="btn btn-secondary px-4"><icons.settings width={20} height={20} />{t("settings")}</Link>
      </header>

      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="font-extrabold">{learner?.placed ? t("level", { level: learner.level }) : t("levelUnknown")}</p>
        <Link href={`/${lang}/daraja`} className="btn btn-secondary">{learner?.placed ? t("retest") : t("takeTest")}</Link>
      </div>

      <dl className="card grid grid-cols-2 gap-x-4 gap-y-6 p-5 sm:grid-cols-4">
        {tiles.map((s, i) => (
          <div key={s.label} className="rise" style={stagger(i)}>
            <dt className="text-sm font-semibold text-fg-muted">{s.label}</dt>
            <dd className="text-flashcard font-black"><CountUp value={s.value} /></dd>
            {s.note && <dd className="text-xs font-semibold text-fg-subtle">{s.note}</dd>}
          </div>
        ))}
      </dl>

      {learner && <ActivityChart days={lastDays(data.stats, learner.id, data.today, CHART_DAYS)} goal={goal} />}

      {books.length > 0 && <WeakTopics lang={lang} profileId={profileId} />}

      {books.length > 0 && (
        <section aria-labelledby="books" className="card space-y-4 p-5">
          <h2 id="books" className="text-xl font-extrabold">{t("books")}</h2>
          {books.map((b) => (
            <div key={b.editionId} className="space-y-1">
              <p className="flex justify-between gap-3 font-bold"><span>{b.title}</span><span className="shrink-0 text-fg-muted">{b.done}/{b.total}</span></p>
              <div className="h-2 overflow-hidden rounded-full bg-surface-sunken">
                <div className="h-full rounded-full bg-primary" style={{ width: `${b.total ? (b.done / b.total) * 100 : 0}%` }} />
              </div>
              {b.results.length > 0 && (
                <details className="pt-1">
                  <summary className="cursor-pointer text-sm font-bold text-primary-soft-fg">{t("results")}</summary>
                  {b.results.map((c) => (
                    <div key={c.title} className="mt-2">
                      <p className="text-sm font-extrabold text-fg-muted">{c.title}</p>
                      <ul>
                        {c.lessons.map((l) => (
                          <li key={l.id} className="flex justify-between gap-3 py-1">
                            <span className="min-w-0 truncate">{l.title}</span>
                            <span className={`shrink-0 font-bold ${l.passed ? "text-success" : "text-danger"}`}>{Math.round(l.score * 100)}%</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </details>
              )}
            </div>
          ))}
        </section>
      )}

      {badges.length > 0 && (
        <section aria-labelledby="badges" className="space-y-3">
          <h2 id="badges" className="text-xl font-extrabold">{t("achievements", { n: unlocked.size, total: badges.length })}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {badges.map((a) => {
              const at = unlocked.get(a.code);
              return (
                <li key={a.code} className={`card flex gap-3 p-4 ${at ? "" : "bg-transparent"}`}>
                  <span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center rounded-full ${at ? "bg-accent text-accent-fg" : "bg-surface-sunken text-fg-subtle"}`}>{at ? <icons.check strokeWidth={3} /> : <icons.lock width={18} height={18} />}</span>
                  <div className="min-w-0">
                    <p className="font-extrabold">{a.title}</p>
                    <p className="text-sm text-fg-muted">{a.description}</p>
                    <p className="text-xs font-semibold text-fg-subtle">{at ? t("earned", { date: `${dayLabel(dayOf(new Date(at)))}.${dayOf(new Date(at)).slice(0, 4)}` }) : t("notYet")}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
