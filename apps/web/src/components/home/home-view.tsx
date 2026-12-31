"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { icons, type IconName } from "@/components/icons";
import { IconTile } from "@/components/icon-tile";
import { BarField } from "@/components/motion/bar-field";
import { Book3D } from "@/components/motion/book-3d";
import { OpenBookLink } from "@/components/motion/open-link";
import { Tilt } from "@/components/motion/tilt";
import { stagger } from "@/lib/stagger";
import { buildQueue, reviewMinutes } from "@/lib/review/queue";
import { lastDays, type DayTotal } from "@/lib/stats";
import { useLearningData } from "@/lib/use-learning-data";

/** Bugun: one thing to do now (the next lesson), then what else is waiting, then the week. */
export function HomeView({ lang, profileId, name, goal, newPerDay }: { lang: string; profileId: string; name: string; goal: number; newPerDay: number }) {
  const t = useTranslations("home");
  const data = useLearningData(profileId, lang);

  const queue = data ? buildQueue(data.cards, new Date(), newPerDay - data.introducedToday) : null;
  const waiting = queue ? queue.due + queue.fresh : 0;
  const book = data?.books[0];
  const finished = !!book && book.total > 0 && book.done >= book.total;

  return (
    <div className="space-y-5">
      <h1 className="text-[1.75rem] leading-tight font-black">{t("greeting", { name })}</h1>

      <section data-book-scene aria-label={book?.title ?? t("empty")} className="relative min-h-80 overflow-hidden rounded-sheet bg-hero text-white">
        <BarField />
        {data && (
          <div className="relative grid items-center gap-x-6 gap-y-2 p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-9">
            <Tilt className="order-first grid place-items-center py-3 sm:order-last sm:px-8 [--w:8.5rem] sm:[--w:11.5rem]">
              <Book3D book={{ title: book?.title ?? "Tilchi", coverUrl: book?.coverUrl, lang }} page={book?.next?.title} />
            </Tilt>
            <div className="rise min-w-0">
              {book ? (
                <>
                  <p className="font-semibold text-brand-100">{book.next ? t("lessonNo", { book: book.title, n: book.next.number }) : book.title}</p>
                  <p className="mt-1 text-[2rem] leading-[1.1] font-black text-balance break-words sm:text-[2.5rem]">{book.next?.title ?? (finished ? t("bookDone") : book.title)}</p>
                  <p className="mt-3 text-sm font-semibold text-brand-100">{t("lessonsDone", { done: book.done, total: book.total })}</p>
                  <div className="mt-2 h-2 max-w-xs overflow-hidden rounded-full bg-white/20">
                    <div className="h-full rounded-full bg-sun-400" style={{ width: `${book.total ? (book.done / book.total) * 100 : 0}%` }} />
                  </div>
                  <OpenBookLink href={`/${lang}/oqish?nashr=${book.editionId}`} className="btn btn-accent mt-6 w-full sm:w-auto">
                    {t(finished ? "openBook" : book.done ? "continueBook" : "startLesson")}
                    <icons.arrowRight width={18} height={18} />
                  </OpenBookLink>
                </>
              ) : (
                <>
                  <p className="text-[1.75rem] leading-[1.15] font-black text-balance">{t("empty")}</p>
                  <p className="mt-2 text-brand-50">{t("emptyHint")}</p>
                  <Link href={`/${lang}/kitoblar`} className="btn btn-accent mt-6 w-full sm:w-auto">{t("chooseBook")}<icons.arrowRight width={18} height={18} /></Link>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      {data && (
        <div className="grid gap-3 sm:grid-cols-2">
          {!data.learner?.placed && <Row i={1} href={`/${lang}/daraja`} icon="target" title={t("placement")} hint={t("placementHint")} />}
          {waiting > 0 && <Row i={2} href={`/${lang}/takrorlash`} icon="takrorlash" title={t("waiting", { n: waiting })} hint={t("waitingHint", { n: reviewMinutes(waiting) })} />}
          {book && <Row i={3} href={`/${lang}/suhbat`} icon="suhbat" title={t("talk")} hint={t("talkHint")} />}
        </div>
      )}

      {data?.learner && <Week days={lastDays(data.stats, data.learner.id, data.today, 7)} goal={goal} />}
    </div>
  );
}

function Row({ i, href, icon, title, hint }: { i: number; href: string; icon: IconName; title: string; hint: string }) {
  return (
    <Link href={href} style={stagger(i)} className="card rise group flex items-center gap-4 p-4 transition-colors last:odd:sm:col-span-2 hover:border-primary">
      <IconTile icon={icon} />
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">{title}</span>
        <span className="block text-sm text-fg-muted">{hint}</span>
      </span>
      <icons.arrowRight width={20} height={20} className="shrink-0 text-fg-subtle transition-transform duration-300 ease-spring group-hover:translate-x-1" />
    </Link>
  );
}

/** Study minutes of the last seven days as the logo's bars. A quiet day is just a short bar. */
function Week({ days, goal }: { days: DayTotal[]; goal: number }) {
  const t = useTranslations("home");
  const names = t("days").split(",");
  const active = days.filter((d) => d.minutes > 0 || d.cardsReviewed > 0).length;
  const today = days.at(-1)!.minutes;
  const max = Math.max(goal, ...days.map((d) => d.minutes));
  return (
    <section className="card rise flex flex-wrap items-end justify-between gap-x-8 gap-y-5 p-5" style={stagger(4)}>
      <div>
        <h2 className="text-lg font-extrabold">{active ? t("week", { n: active }) : t("weekNone")}</h2>
        <p className="text-fg-muted">{today >= goal ? t("goalMet", { done: today }) : t("weekToday", { goal, done: today })}</p>
      </div>
      <div aria-hidden="true" className="flex gap-2.5">
        {days.map((d, i) => (
          <span key={d.day} className="flex flex-col items-center gap-1.5">
            <span className="flex h-20 items-end">
              <span className={`grow-up block w-5 rounded-full ${!d.minutes ? "bg-line" : i === days.length - 1 ? "bg-accent" : "bg-primary"}`}
                style={{ ...stagger(i), height: `${Math.max(25, (d.minutes / max) * 100)}%` }} />
            </span>
            <span className={`text-xs ${i === days.length - 1 ? "font-extrabold" : "text-fg-muted"}`}>{names[new Date(`${d.day}T00:00:00Z`).getUTCDay()]}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
