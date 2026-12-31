"use client";
import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { icons } from "@/components/icons";
import { LinkRow } from "@/components/link-row";
import { SpeakButton } from "@/components/player/audio";
import { dayOf } from "@/lib/day";
import { warmOfflinePages } from "@/lib/offline/caches";
import { getDb, type CardRow } from "@/lib/offline/db";
import { syncOnce } from "@/lib/offline/sync";
import { buildQueue, reviewMinutes, shortDuration } from "@/lib/review/queue";
import { useLive } from "@/lib/use-live";
import { useOnline } from "@/lib/use-online";
import { cardBack, cardFront, listWords, wordStatus, type WordStatus } from "@/lib/vocab/list";

const PAGE = 100;
const FILTERS = ["all", "new", "learning", "known"] as const;
const BADGE: Record<WordStatus, string> = {
  new: "bg-info-soft text-info-soft-fg",
  learning: "bg-accent-soft text-accent-text",
  known: "bg-success-soft text-success-soft-fg",
};

/** Every word this learner has cards for, read from the device (so it works offline). */
export function VocabList({ lang, profileId, newPerDay }: { lang: string; profileId: string; newPerDay: number }) {
  const t = useTranslations("vocab");
  const db = useMemo(() => getDb(profileId), [profileId]);
  const online = useOnline();
  const [synced, setSynced] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    void syncOnce(db, profileId).catch(() => {}).finally(() => setSynced(true));
    void warmOfflinePages(lang);
  }, [db, profileId, lang]);

  const data = useLive(async () => {
    const learner = (await db.learners.toArray()).find((l) => l.languageCode === lang);
    if (!learner) return { cards: [], introduced: 0 };
    const introduced = ((await db.meta.get(`new:${learner.id}:${dayOf(new Date())}`))?.value as string[] | undefined)?.length ?? 0;
    return { cards: await db.cards.where("learnerId").equals(learner.id).toArray(), introduced };
  }, [db, lang]);
  const cards = data?.cards;

  if (cards === undefined || (!synced && !cards.length)) return <p role="status" className="text-fg-muted">{t("loading")}</p>;

  const queue = buildQueue(cards, new Date(), newPerDay - data!.introduced);
  const waiting = queue.due + queue.fresh;
  const list = listWords(cards, query, filter, lang);
  const refresh = () => syncOnce(db, profileId).catch(() => {});

  async function remove(card: CardRow) {
    if (!window.confirm(t("confirmDelete", { word: cardFront(card) }))) return;
    const res = await fetch("/api/cards", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ profileId, cardId: card.id }) }).catch(() => null);
    if (res?.ok || res?.status === 404) await refresh();
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-title font-black">{t("title")}</h1>
        <p className="text-sm font-bold text-fg-muted">{t("total", { n: cards.length })}</p>
      </header>

      {cards.length > 0 && (
        <section className="rise flex flex-wrap items-center justify-between gap-4 rounded-sheet bg-hero p-6 text-white">
          <div>
            <p className="text-title font-black">{waiting ? t("waiting", { n: waiting }) : t("nothing")}</p>
            {waiting > 0 && <p className="text-brand-100">{t("waitingHint", { n: reviewMinutes(waiting) })}</p>}
          </div>
          {waiting > 0 && <Link href={`/${lang}/takrorlash`} className="btn btn-accent w-full sm:w-auto">{t("review")}<icons.arrowRight width={18} height={18} /></Link>}
        </section>
      )}

      {lang === "ru" && <LinkRow i={1} href="/ru/grammatika" icon="list" title={t("grammar")} hint={t("grammarHint")} />}

      <AddWord profileId={profileId} lang={lang} online={online} onAdded={refresh} />

      {cards.length > 0 && (
        <>
          <input type="search" className="field" placeholder={t("search")} aria-label={t("search")} value={query}
            onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }} />
          <div role="group" aria-label={t("filter")} className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => { setFilter(f); setShown(PAGE); }}
                className={`min-h-11 rounded-full border-2 px-4 text-sm font-bold ${filter === f ? "border-primary bg-primary-soft text-primary-soft-fg" : "border-line bg-surface"}`}>
                {t(`filter_${f}`)} · {f === "all" ? cards.length : cards.filter((c) => wordStatus(c) === f).length}
              </button>
            ))}
          </div>
        </>
      )}

      {!cards.length && <p className="card p-5 text-fg-muted">{t("empty")}</p>}
      {cards.length > 0 && !list.length && <p className="card p-5 text-fg-muted">{t("noMatch")}</p>}

      <ul className={list.length ? "card divide-y divide-line" : "hidden"}>
        {list.slice(0, shown).map((c) => {
          const status = wordStatus(c);
          const wait = Date.parse(c.due) - Date.now();
          return (
            <li key={c.id} className="flex items-center gap-3 p-3.5">
              <SpeakButton text={cardFront(c)} audioUrl={c.word?.audioUrl} lang={lang} />
              <div className="min-w-0 flex-1">
                <p className="break-words"><span lang={lang} className="text-lesson font-extrabold">{cardFront(c)}</span> <span className="text-fg-muted">— {cardBack(c)}</span></p>
                {c.word?.example && <p lang={lang} className="text-sm text-fg-muted">{c.word.example}</p>}
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-fg-subtle">
                  <span className={`rounded-full px-2 py-0.5 ${BADGE[status]}`}>{t(`status_${status}`)}</span>
                  <span>{t(`source_${c.source === "manual" || c.source === "ai" ? c.source : "lesson"}`)}</span>
                  {status !== "new" && <span>{wait <= 0 ? t("dueNow") : t("dueIn", { time: shortDuration(wait) })}</span>}
                </p>
              </div>
              <Strength status={status} />
              {(c.source === "manual" || c.source === "ai") && (
                <button type="button" disabled={!online} onClick={() => void remove(c)} aria-label={t("delete", { word: cardFront(c) })}
                  className="grid size-11 shrink-0 place-items-center rounded-full text-fg-subtle enabled:hover:bg-danger-soft enabled:hover:text-danger-soft-fg disabled:opacity-40">✕</button>
              )}
            </li>
          );
        })}
      </ul>
      {list.length > shown && <button type="button" className="btn btn-secondary w-full" onClick={() => setShown(shown + PAGE)}>{t("more")}</button>}
    </div>
  );
}

/** The logo's bars: one for a new word, two while learning it, three once it is known. */
function Strength({ status }: { status: WordStatus }) {
  const on = { new: 1, learning: 2, known: 3 }[status];
  return (
    <span aria-hidden="true" className="flex h-7 shrink-0 items-end gap-1">
      {["h-2.5", "h-4.5", "h-7"].map((h, i) => <span key={h} className={`w-1.5 rounded-full ${h} ${i < on ? (status === "known" ? "bg-success" : "bg-accent") : "bg-line"}`} />)}
    </span>
  );
}

function AddWord({ profileId, lang, online, onAdded }: { profileId: string; lang: string; online: boolean; onAdded: () => Promise<unknown> }) {
  const t = useTranslations("vocab");
  const [open, setOpen] = useState(false);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/cards", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ profileId, languageCode: lang, front, back }),
    }).catch(() => null);
    if (res?.ok) {
      setFront(""); setBack("");
      await onAdded();
      setMessage({ text: t("added"), bad: false });
    } else {
      const error = res ? ((await res.json().catch(() => ({}))) as { error?: string }).error : "offline";
      setMessage({ text: t(error === "duplicate" ? "errDuplicate" : error === "limit" ? "errLimit" : error === "offline" ? "needOnline" : "errAdd"), bad: true });
    }
    setBusy(false);
  }

  if (!open) return <button type="button" className="btn btn-secondary" onClick={() => setOpen(true)}>+ {t("add")}</button>;
  return (
    <form onSubmit={submit} className="card space-y-3 p-4">
      <h2 className="font-extrabold">{t("add")}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-semibold">{t("front")}
          <input className="field" lang={lang} value={front} maxLength={200} required autoFocus autoCapitalize="off" onChange={(e) => setFront(e.target.value)} />
        </label>
        <label className="space-y-1 text-sm font-semibold">{t("back")}
          <input className="field" value={back} maxLength={200} required autoCapitalize="off" onChange={(e) => setBack(e.target.value)} />
        </label>
      </div>
      {!online && <p className="text-sm text-fg-muted">{t("needOnline")}</p>}
      {message && <p role="status" className={`text-sm font-semibold ${message.bad ? "text-danger" : "text-success"}`}>{message.text}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={busy || !online || !front.trim() || !back.trim()}>{t("save")}</button>
        <button type="button" className="btn btn-secondary" onClick={() => { setOpen(false); setMessage(null); }}>{t("close")}</button>
      </div>
    </form>
  );
}
