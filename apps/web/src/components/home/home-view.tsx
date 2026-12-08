"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { icons, type IconName } from "@/components/icons";
import { IconTile, type Tone } from "@/components/icon-tile";
import { buildQueue } from "@/lib/review/queue";
import { lastDays } from "@/lib/stats";
import { useLearningData } from "@/lib/use-learning-data";

const QUICK: { key: "kitoblar" | "takrorlash" | "lugat" | "suhbat"; icon: IconName; tone: Tone }[] = [
  { key: "kitoblar", icon: "kitoblar", tone: "violet" },
  { key: "takrorlash", icon: "takrorlash", tone: "orange" },
  { key: "lugat", icon: "lugat", tone: "green" },
  { key: "suhbat", icon: "suhbat", tone: "blue" },
];

export function HomeView({ lang, profileId, name, goal, newPerDay }: { lang: string; profileId: string; name: string; goal: number; newPerDay: number }) {
  const t = useTranslations("home");
  const nav = useTranslations("nav");
  const data = useLearningData(profileId, lang);

  const today = data?.learner ? lastDays(data.stats, data.learner.id, data.today, 1)[0]! : null;
  const minutes = today?.minutes ?? 0;
  const pct = Math.min(100, Math.round((minutes / goal) * 100));
  const queue = data ? buildQueue(data.cards, new Date(), newPerDay - data.introducedToday) : null;
  const waiting = queue ? queue.due + queue.fresh : 0;
  const book = data?.books[0];

  return (
    <div className="space-y-7">
      <header>
        <h1 className="text-[1.75rem] leading-tight font-black">{t("greeting", { name })}</h1>
        <p className="mt-1 font-medium text-fg-muted">{t("subtitle")}</p>
      </header>

      {/* Daily goal: the reference's storage card, as a learning ring. */}
      <section aria-labelledby="goal" className="relative overflow-hidden rounded-[1.75rem] bg-hero p-5 text-white shadow-card sm:p-6">
        <div aria-hidden="true" className="absolute -top-16 -right-10 size-48 rounded-full bg-white/8" />
        <div aria-hidden="true" className="absolute -bottom-20 left-24 size-40 rounded-full bg-white/6" />
        <div className="relative flex items-center gap-5">
          <Ring pct={pct} />
          <div className="min-w-0">
            <p id="goal" className="text-sm font-semibold text-brand-100">{t("goalLabel")}</p>
            <p className="mt-0.5 text-2xl font-black">{t("goalValue", { done: minutes, goal })}</p>
          </div>
        </div>
        <div className="relative mt-5 h-2 overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full bg-sun-400" style={{ width: `${Math.max(pct, 2)}%` }} />
        </div>
        <div className="relative mt-3 flex items-center justify-between gap-3 text-sm font-semibold text-brand-50">
          <span>{t("reviewedToday", { n: today?.cardsReviewed ?? 0 })}</span>
          <span className="inline-flex items-center gap-1.5">
            <icons.flame width={16} height={16} className="text-sun-300" />
            {t("streak", { n: data?.learner?.streakDays ?? 0 })}
          </span>
        </div>
      </section>

      {data && !data.learner?.placed && (
        <Link href={`/${lang}/daraja`} className="card flex items-center gap-4 p-4 transition hover:-translate-y-0.5">
          <IconTile icon="progress" tone="blue" />
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold">{t("placement")}</span>
            <span className="block text-sm text-fg-muted">{t("placementHint")}</span>
          </span>
          <icons.arrowRight width={20} height={20} />
        </Link>
      )}

      {waiting > 0 && (
        <Link href={`/${lang}/takrorlash`} className="card flex items-center gap-4 p-4 transition hover:-translate-y-0.5">
          <IconTile icon="takrorlash" tone="orange" />
          <span className="min-w-0 flex-1 font-extrabold">{t("waiting", { n: waiting })}</span>
          <icons.arrowRight width={20} height={20} />
        </Link>
      )}

      <section aria-labelledby="quick">
        <h2 id="quick" className="text-xl font-extrabold">{t("quickActions")}</h2>
        <ul className="mt-3 grid grid-cols-4 gap-2.5 sm:gap-4">
          {QUICK.map(({ key, icon, tone }) => (
            <li key={key}>
              <Link href={`/${lang}/${key}`} className="card flex h-full flex-col items-center gap-2 px-1 pt-3.5 pb-3 text-center transition hover:-translate-y-0.5">
                <IconTile icon={icon} tone={tone} />
                <span className="text-[0.8125rem] leading-tight font-bold">{nav(key)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="mybook">
        <h2 id="mybook" className="text-xl font-extrabold">{t("myBook")}</h2>
        {book ? (
          <div className="card mt-3 space-y-3 p-5">
            <p className="text-xl leading-snug font-black">{book.title}</p>
            <p className="text-sm font-semibold text-fg-muted">{t("lessonsDone", { done: book.done, total: book.total })}</p>
            <div className="h-2 overflow-hidden rounded-full bg-surface-sunken">
              <div className="h-full rounded-full bg-primary" style={{ width: `${book.total ? (book.done / book.total) * 100 : 0}%` }} />
            </div>
            {/* A plain link, so it also works offline from the cached page. */}
            <a href={`/${lang}/oqish?nashr=${book.editionId}`} className="btn btn-primary w-full sm:w-auto">
              {t("continueBook")}
              <icons.arrowRight width={18} height={18} />
            </a>
          </div>
        ) : data ? (
          <div className="mt-3 flex flex-col items-center gap-5 rounded-[1.75rem] border-2 border-dashed border-brand-200 bg-surface/70 p-5 text-center sm:flex-row sm:text-left">
            <BooksArt />
            <div className="flex-1">
              <p className="text-xl leading-snug font-black">{t("empty")}</p>
              <p className="mt-1 text-sm text-fg-muted">{t("emptyHint")}</p>
              <Link href={`/${lang}/kitoblar`} className="btn btn-primary mt-4 w-full sm:w-auto">
                {t("chooseBook")}
                <icons.arrowRight width={18} height={18} />
              </Link>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function Ring({ pct }: { pct: number }) {
  const r = 32;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid size-[5.5rem] shrink-0 place-items-center">
      <svg viewBox="0 0 80 80" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="40" cy="40" r={r} fill="none" stroke="white" strokeOpacity="0.22" strokeWidth="9" />
        <circle cx="40" cy="40" r={r} fill="none" stroke="white" strokeWidth="9" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      </svg>
      <span className="text-lg font-black">{pct}%</span>
    </div>
  );
}

/** Stacked books with the logo's amber bar as a bookmark (the reference's folder illustration). */
function BooksArt() {
  return (
    <svg viewBox="0 0 120 96" className="w-32 shrink-0" aria-hidden="true">
      <rect x="10" y="70" width="100" height="20" rx="6" fill="#8b5cf6" />
      <rect x="10" y="70" width="100" height="5" rx="2.5" fill="#a78bfa" />
      <rect x="18" y="48" width="86" height="20" rx="6" fill="#22a6b3" />
      <rect x="18" y="48" width="86" height="5" rx="2.5" fill="#5cc8d2" />
      <rect x="12" y="26" width="92" height="20" rx="6" fill="#3b82f6" />
      <rect x="12" y="26" width="92" height="5" rx="2.5" fill="#7aa7f8" />
      <rect x="26" y="33" width="40" height="5" rx="2.5" fill="white" fillOpacity="0.7" />
      <rect x="84" y="10" width="9" height="40" rx="3" fill="#f2a93b" />
    </svg>
  );
}
