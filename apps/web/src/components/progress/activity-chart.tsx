"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { stagger } from "@/lib/stagger";
import { dayLabel, type DayTotal } from "@/lib/stats";

/** One series (study minutes per day) against the daily goal: no legend, the title names it. */
export function ActivityChart({ days, goal }: { days: DayTotal[]; goal: number }) {
  const t = useTranslations("progress");
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(goal, ...days.map((d) => d.minutes)) * 1.1;
  const tip = active === null ? null : days[active]!;

  return (
    <section aria-labelledby="activity" className="card space-y-3 p-5">
      <h2 id="activity" className="text-xl font-extrabold">{t("activity", { n: days.length })}</h2>
      <p className="min-h-6 text-sm font-semibold text-fg-muted" aria-live="polite">
        {tip ? t("dayDetail", { day: dayLabel(tip.day), minutes: tip.minutes, reviews: tip.cardsReviewed, xp: tip.xp }) : t("chartHint")}
      </p>

      <div className="relative h-40" onPointerLeave={() => setActive(null)}>
        <div aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-line-strong" style={{ bottom: `${(goal / max) * 100}%` }}>
          <span className="absolute -top-5 right-0 text-xs font-semibold text-fg-muted">{t("goalLine", { n: goal })}</span>
        </div>
        <div className="flex h-full items-end gap-0.5 border-b border-line">
          {days.map((d, i) => (
            <button key={d.day} type="button" onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
              aria-label={t("dayDetail", { day: dayLabel(d.day), minutes: d.minutes, reviews: d.cardsReviewed, xp: d.xp })}
              className="flex h-full flex-1 items-end justify-center">
              <span className={`grow-up block w-full max-w-5 rounded-t-full bg-primary ${active !== null && active !== i ? "opacity-50" : ""}`}
                style={{ ...stagger(i), height: d.minutes ? `max(${(d.minutes / max) * 100}%, 4px)` : 0 }} />
            </button>
          ))}
        </div>
      </div>
      <div aria-hidden="true" className="flex justify-between text-xs text-fg-subtle">
        <span>{dayLabel(days[0]!.day)}</span>
        <span>{dayLabel(days[Math.floor(days.length / 2)]!.day)}</span>
        <span>{t("today")}</span>
      </div>

      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer py-2 font-bold text-primary">{t("asTable")}</summary>
        <table className="w-full text-left">
          <thead><tr><th className="py-1">{t("colDay")}</th><th>{t("colMinutes")}</th><th>{t("colReviews")}</th><th>XP</th></tr></thead>
          <tbody>
            {[...days].reverse().map((d) => (
              <tr key={d.day} className="border-t"><td className="py-1">{dayLabel(d.day)}</td><td>{d.minutes}</td><td>{d.cardsReviewed}</td><td>{d.xp}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
