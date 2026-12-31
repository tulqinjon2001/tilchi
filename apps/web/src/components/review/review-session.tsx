"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { RatingValue } from "@tilchi/srs";
import { icons } from "@/components/icons";
import { celebrate } from "@/components/motion/effects";
import { SpeakButton } from "@/components/player/audio";
import { dayOf } from "@/lib/day";
import { isCalm } from "@/lib/motion";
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
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; dx: number } | null>(null);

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
    if (!finished || !done) return;
    celebrate();
    if (navigator.onLine) void syncOnce(db, profileId).catch(() => {});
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
      // Known words leave to the right, the rest to the left; then the next card comes in.
      const el = sheet.current;
      if (el && !isCalm()) {
        const way = rating >= 3 ? 1 : -1;
        await el.animate([{}, { transform: `translate(${way * innerWidth * 0.8}px, 30px) rotate(${way * 16}deg)`, opacity: 0 }], { duration: 240, easing: "ease-in", fill: "forwards" }).finished.catch(() => {});
      }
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

  const loading = <p role="status" className="py-6 text-fg-muted">{t("loading")}</p>;
  if (data === undefined || (!synced && !card)) return loading;

  const left = queue ? queue.due + queue.fresh : 0;
  const header = (
    <header className="flex items-center gap-3 pt-3">
      <Link href={`/${lang}/lugat`} aria-label={t("exit")} className="-ml-2.5 grid size-11 shrink-0 place-items-center rounded-full text-fg-muted hover:bg-surface-sunken hover:text-fg"><icons.x /></Link>
      <h1 className="sr-only">{t("title")}</h1>
      <div aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-line">
        <div className="h-full origin-left rounded-full bg-primary transition-transform duration-500 ease-glide" style={{ transform: `scaleX(${finished ? 1 : done / Math.max(1, done + left)})` }} />
      </div>
      {queue && !finished && <p className="text-sm font-bold text-fg-muted">{t("left", { due: queue.due, fresh: queue.fresh })}</p>}
    </header>
  );

  if (!data || !card) {
    return (
      <div className="flex flex-1 flex-col">
        {header}
        <div className="pop my-auto space-y-2 py-10 text-center">
          <p className="text-title font-black text-balance">{!data?.cards.length ? t("empty") : done ? t("sessionDone", { n: done }) : t("nothingDue")}</p>
          <p className="text-fg-muted">
            {!data?.cards.length ? t("emptyHint") : queue?.later ? t("nextIn", { time: shortDuration(Date.parse(queue.later) - now.getTime()) }) : t("comeTomorrow")}
          </p>
          <Link href={`/${lang}`} className="btn btn-primary mt-5">{t("home")}</Link>
        </div>
      </div>
    );
  }

  const intervals = previewIntervals(card, now);
  const lean = (dx: number) => {
    const el = sheet.current;
    if (!el) return;
    el.style.transition = dx ? "none" : "";
    el.style.transform = dx ? `translateX(${dx}px) rotate(${dx / 22}deg)` : "";
    el.style.setProperty("--good", String(Math.max(0, Math.min(1, dx / 110))));
    el.style.setProperty("--bad", String(Math.max(0, Math.min(1, -dx / 110))));
  };
  const down = (e: PointerEvent) => { if (!busy && !e.button && !(e.target as HTMLElement).closest("button")) drag.current = { x: e.clientX, dx: 0 }; };
  const slide = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || !shown) return;
    if (!d.dx && Math.abs(e.clientX - d.x) > 6) sheet.current?.setPointerCapture(e.pointerId);
    d.dx = e.clientX - d.x;
    if (Math.abs(d.dx) > 6) lean(d.dx);
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!shown) return reveal();
    if (Math.abs(d.dx) > 100) void rate(d.dx > 0 ? 3 : 1);
    else lean(0);
  };

  // Reversed, the word is the answer: hearing it early would give it away.
  const speak = (light: boolean) => <span className={light ? "rounded-full bg-white" : ""}><SpeakButton text={cardFront(card)} audioUrl={card.word?.audioUrl} lang={lang} /></span>;
  const face = "col-start-1 row-start-1 flex min-h-[min(26rem,52dvh)] flex-col items-center justify-center gap-5 rounded-sheet p-7 text-center [backface-visibility:hidden]";
  return (
    <div className="flex flex-1 flex-col">
      {header}
      <div className="my-auto py-6 [perspective:1300px]">
        <div key={`${card.id}:${done}`} ref={sheet} onPointerDown={down} onPointerMove={slide} onPointerUp={up} onPointerCancel={() => { drag.current = null; lean(0); }}
          className="pop relative mx-auto max-w-md cursor-pointer touch-pan-y transition-transform duration-500 ease-spring select-none [transform-style:preserve-3d]">
          <div className={`grid transition-transform duration-700 ease-spring [transform-style:preserve-3d] ${shown ? "[transform:rotateY(180deg)]" : ""}`}>
            <section aria-hidden={shown} inert={shown} className={`${face} border border-line bg-surface`}>
              {card.state === 0 && <p className="rounded-full bg-primary-soft px-3 py-1 text-sm font-bold text-primary-soft-fg">{t("newWord")}</p>}
              <p lang={reverse ? undefined : lang} className="max-w-full text-[2.5rem] leading-tight font-black break-words">{reverse ? cardBack(card) : cardFront(card)}</p>
              {!reverse && speak(false)}
              <p className="text-sm text-fg-muted">{t("flipHint")}</p>
            </section>
            {shown && (
              <section className={`${face} [transform:rotateY(180deg)] bg-hero text-white`}>
                <p lang={reverse ? undefined : lang} className="font-semibold text-brand-100">{reverse ? cardBack(card) : cardFront(card)}</p>
                <p lang={reverse ? lang : undefined} className="max-w-full text-[2.25rem] leading-tight font-black break-words">{reverse ? cardFront(card) : cardBack(card)}</p>
                {speak(true)}
                {card.word?.example && <p lang={lang} className="text-brand-50">{card.word.example}</p>}
              </section>
            )}
          </div>
          <span aria-hidden="true" style={{ opacity: "var(--good, 0)" }} className="absolute top-5 left-5 z-10 rounded-full bg-success-soft px-4 py-1.5 font-extrabold text-success-soft-fg [transform:translateZ(40px)]">{t("good")}</span>
          <span aria-hidden="true" style={{ opacity: "var(--bad, 0)" }} className="absolute top-5 right-5 z-10 rounded-full bg-danger-soft px-4 py-1.5 font-extrabold text-danger-soft-fg [transform:translateZ(40px)]">{t("again")}</span>
        </div>
      </div>
      <div className="space-y-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {!shown
          ? <button type="button" className="btn btn-primary w-full" onClick={reveal}>{t("show")}</button>
          : (
            <>
              <p className="text-center text-sm text-fg-muted">{t("swipeHint")}</p>
              <div className="grid grid-cols-4 gap-2">
                {RATINGS.map((r) => (
                  <button key={r.value} type="button" disabled={busy} onClick={() => void rate(r.value)}
                    className={`flex min-h-16 flex-col items-center justify-center rounded-button px-1 font-extrabold transition-transform duration-300 ease-spring enabled:hover:-translate-y-0.5 enabled:active:scale-95 ${r.tone}`}>
                    <span className="text-sm sm:text-base">{t(r.key)}</span>
                    <span className="text-xs font-semibold">{shortDuration(intervals[r.value])}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        <button type="button" className="mx-auto block min-h-11 px-4 text-sm font-bold text-primary" onClick={() => { setShown(false); void db.meta.put({ key: REVERSE, value: !reverse }); }}>
          ⇄ {reverse ? t("fromTranslation") : t("fromWord")}
        </button>
      </div>
    </div>
  );
}
