"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { RatingValue } from "@tilchi/srs";
import { SpeakButton } from "@/components/player/audio";
import { dayOf } from "@/lib/day";
import { warmOfflinePages } from "@/lib/offline/caches";
import { getDb } from "@/lib/offline/db";
import { recordReview } from "@/lib/offline/mutations";
import { syncOnce } from "@/lib/offline/sync";
import { buildQueue, previewIntervals, shortDuration } from "@/lib/review/queue";
import { pronounce } from "@/lib/speak";
import { useLive } from "@/lib/use-live";
import { useStudyTime } from "@/lib/use-study-time";
import { cardBack, cardFront } from "@/lib/vocab/list";

const RATINGS: { value: RatingValue; key: "again" | "hard" | "good" | "easy"; tone: string }[] = [
  { value: 1, key: "again", tone: "bg-danger-soft text-danger-soft-fg" },
  { value: 2, key: "hard", tone: "bg-accent-soft text-accent-text" },
  { value: 3, key: "good", tone: "bg-success-soft text-success-soft-fg" },
  { value: 4, key: "easy", tone: "bg-info-soft text-info-soft-fg" },
];

/** Meta key: ask for the word from its translation instead (per device). */
const REVERSE = "review:reverse";

/** Spaced repetition from the device database: instant, and the same with or without a network. */
export function ReviewSession({ lang, profileId, newPerDay, autoPronounce }: {
  lang: string; profileId: string; newPerDay: number; autoPronounce: boolean;
}) {
  const t = useTranslations("review");
  const db = useMemo(() => getDb(profileId), [profileId]);
  const [synced, setSynced] = useState(false);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void syncOnce(db, profileId).catch(() => {}).finally(() => setSynced(true));
    void warmOfflinePages(lang);
  }, [db, profileId, lang]);

  const data = useLive(async () => {
    const learner = (await db.learners.toArray()).find((l) => l.languageCode === lang);
    if (!learner) return null;
    const cards = await db.cards.where("learnerId").equals(learner.id).toArray();
    const key = `new:${learner.id}:${dayOf(new Date())}`;
    const introduced = ((await db.meta.get(key))?.value as string[] | undefined) ?? [];
    const reverse = (await db.meta.get(REVERSE))?.value === true;
    return { learnerId: learner.id, cards, key, introduced, reverse };
  }, [db, lang]);
  useStudyTime(db, data?.learnerId);

  const now = new Date();
  const queue = data ? buildQueue(data.cards, now, newPerDay - data.introduced.length) : null;
  const card = queue?.next ?? null;
  const reverse = data?.reverse ?? false;
  const finished = !!queue && !card;

  // Send the session's answers as soon as it is over (the background loop also does).
  useEffect(() => {
    if (finished && done > 0 && navigator.onLine) void syncOnce(db, profileId).catch(() => {});
  }, [finished, done, db, profileId]);

  const reveal = useCallback(() => {
    if (!card) return;
    setShown(true);
    if (autoPronounce) pronounce(card.word?.audioUrl, cardFront(card), lang);
  }, [card, autoPronounce, lang]);

  const rate = useCallback(async (rating: RatingValue) => {
    if (!card || !data || busy) return;
    setBusy(true);
    try {
      await recordReview(db, card.id, rating);
      if (card.state === 0) await db.meta.put({ key: data.key, value: [...data.introduced, card.id] });
      setShown(false);
      setDone((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }, [card, data, busy, db]);

  // Keyboard: space or Enter shows the answer, 1-4 rates it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || (e.target as HTMLElement).closest("button, a, input, select, textarea")) return;
      if (!shown && (e.key === " " || e.key === "Enter")) { e.preventDefault(); reveal(); }
      else if (shown && ["1", "2", "3", "4"].includes(e.key)) void rate(Number(e.key) as RatingValue);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shown, reveal, rate]);

  const loading = <p role="status" className="text-fg-muted">{t("loading")}</p>;
  if (data === undefined || (!synced && !card)) return loading;

  const header = (
    <header className="flex flex-wrap items-baseline justify-between gap-2">
      <h1 className="text-title font-black">{t("title")}</h1>
      {queue && !finished && <p className="text-sm font-bold text-fg-muted">{t("left", { due: queue.due, fresh: queue.fresh })}</p>}
      {data && !finished && (
        <button type="button" className="btn btn-secondary w-full sm:w-auto" onClick={() => { setShown(false); void db.meta.put({ key: REVERSE, value: !reverse }); }}>
          ⇄ {reverse ? t("fromTranslation") : t("fromWord")}
        </button>
      )}
    </header>
  );

  if (!data || !card) {
    return (
      <div className="space-y-5">
        {header}
        <div className="card space-y-2 p-6 text-center">
          <p className="text-prompt font-extrabold">{!data?.cards.length ? t("empty") : done ? t("sessionDone", { n: done }) : t("nothingDue")}</p>
          <p className="text-fg-muted">
            {!data?.cards.length ? t("emptyHint") : queue?.later ? t("nextIn", { time: shortDuration(Date.parse(queue.later) - now.getTime()) }) : t("comeTomorrow")}
          </p>
        </div>
      </div>
    );
  }

  const intervals = previewIntervals(card, now);
  return (
    <div className="space-y-5">
      {header}
      <section className="card flex min-h-72 flex-col items-center justify-center gap-4 p-6 text-center">
        {card.state === 0 && <p className="rounded-full bg-primary-soft px-3 py-1 text-sm font-bold text-primary-soft-fg">{t("newWord")}</p>}
        <p lang={reverse ? undefined : lang} className="text-flashcard font-black break-words">{reverse ? cardBack(card) : cardFront(card)}</p>
        {/* Reversed, the word is the answer: hearing it early would give it away. */}
        {!reverse && <SpeakButton text={cardFront(card)} audioUrl={card.word?.audioUrl} lang={lang} />}
        {shown && (
          <div className="w-full space-y-2 border-t pt-4">
            <p lang={reverse ? lang : undefined} className="text-title font-extrabold">{reverse ? cardFront(card) : cardBack(card)}</p>
            {reverse && <div className="flex justify-center"><SpeakButton text={cardFront(card)} audioUrl={card.word?.audioUrl} lang={lang} /></div>}
            {card.word?.example && <p lang={lang} className="text-fg-muted">{card.word.example}</p>}
          </div>
        )}
      </section>
      {!shown
        ? <button type="button" className="btn btn-primary w-full" onClick={reveal}>{t("show")}</button>
        : (
          <div className="grid grid-cols-4 gap-2">
            {RATINGS.map((r) => (
              <button key={r.value} type="button" disabled={busy} onClick={() => void rate(r.value)}
                className={`flex min-h-16 flex-col items-center justify-center rounded-button px-1 font-extrabold transition active:scale-95 ${r.tone}`}>
                <span className="text-sm sm:text-base">{t(r.key)}</span>
                <span className="text-xs font-semibold opacity-80">{shortDuration(intervals[r.value])}</span>
              </button>
            ))}
          </div>
        )}
    </div>
  );
}
