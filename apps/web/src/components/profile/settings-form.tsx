"use client";
import { useState, useTransition, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { GOAL_CHOICES, NEW_WORD_CHOICES, type Settings } from "@/lib/settings";
import { saveSettingsAction } from "@/server/profile/actions";

export function SettingsForm({ initial }: { initial: Settings }) {
  const t = useTranslations("settings");
  const [value, setValue] = useState(initial);
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<"saved" | "failed" | null>(null);

  const change = (patch: Partial<Settings>) => { setValue({ ...value, ...patch }); setStatus(null); };
  function submit(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await saveSettingsAction(value).catch(() => ({ ok: false }));
      setStatus(r.ok ? "saved" : "failed");
    });
  }

  return (
    <form onSubmit={submit} className="card space-y-5 p-5">
      <label className="block space-y-1 font-bold">{t("goal")}
        <select className="field" value={value.dailyGoalMinutes} onChange={(e) => change({ dailyGoalMinutes: Number(e.target.value) })}>
          {GOAL_CHOICES.map((n) => <option key={n} value={n}>{t("minutes", { n })}</option>)}
        </select>
      </label>
      <label className="block space-y-1 font-bold">{t("newWords")}
        <select className="field" value={value.newWordsPerDay} onChange={(e) => change({ newWordsPerDay: Number(e.target.value) })}>
          {NEW_WORD_CHOICES.map((n) => <option key={n} value={n}>{t("words", { n })}</option>)}
        </select>
      </label>
      <label className="flex min-h-11 items-center gap-3 font-bold">
        <input type="checkbox" className="size-5 accent-(--primary)" checked={value.autoPronounce} onChange={(e) => change({ autoPronounce: e.target.checked })} />
        {t("autoPronounce")}
      </label>
      {status && <p role="status" className={`font-semibold ${status === "saved" ? "text-success" : "text-danger"}`}>{t(status)}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending}>{t("save")}</button>
    </form>
  );
}
