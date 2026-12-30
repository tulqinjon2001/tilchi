import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { DownloadButton } from "@/components/download-button";
import { EnrollButton } from "@/components/enroll-button";
import { icons } from "@/components/icons";
import { BarField } from "@/components/motion/bar-field";
import { Book3D } from "@/components/motion/book-3d";
import { OpenBookLink } from "@/components/motion/open-link";
import { Tilt } from "@/components/motion/tilt";
import { stagger } from "@/lib/stagger";
import { requireProfile } from "@/server/auth/session";
import { editionProgress } from "@/server/catalog/enroll";
import { getPublishedBook } from "@/server/catalog/public";

export default async function BookPage({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params;
  const t = await getTranslations("catalog");
  const book = await getPublishedBook(lang, slug);
  if (!book) notFound();
  const { profile } = await requireProfile();
  const progress = await editionProgress(profile.id, book.editionId);
  const started = progress !== null;
  const lessons = book.chapters.flatMap((c) => c.lessons);
  const done = lessons.filter((l) => progress?.get(l.id)?.completedAt).length;
  const owners = book.holders.filter((h) => h.kind === "owner");
  const authors = book.holders.filter((h) => h.kind === "author");

  return (
    <div className="space-y-8">
      <Link href={`/${lang}/kitoblar`} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"><icons.arrowLeft width={18} height={18} />{t("back")}</Link>

      <header data-book-scene className="relative overflow-hidden rounded-sheet bg-hero text-white">
        <BarField />
        <div className="relative grid items-center gap-x-8 gap-y-2 p-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:p-9">
          <Tilt className="grid place-items-center py-3 sm:px-6 [--w:9rem] sm:[--w:11.5rem]"><Book3D book={{ title: book.title, coverUrl: book.coverUrl, lang }} /></Tilt>
          <div className="rise min-w-0">
            <h1 className="text-[2rem] leading-[1.1] font-black text-balance">{book.title}</h1>
            {book.subtitle && <p className="mt-2 text-brand-50">{book.subtitle}</p>}
            <p className="mt-2 text-sm font-semibold text-brand-100">
              {book.levelFrom}–{book.levelTo} · {t("lessons", { n: book.lessonCount })} · {t("edition", { name: book.editionName, year: book.year ? `, ${book.year}` : "" })}
            </p>
            {book.authors.length > 0 && <p className="text-sm text-brand-100">{t("by", { names: book.authors.join(", ") })}</p>}
            <div className="mt-6">
              {started
                ? <OpenBookLink href={`/${lang}/oqish?nashr=${book.editionId}`} className="btn btn-accent w-full sm:w-auto">{t("continue")}<icons.arrowRight width={18} height={18} /></OpenBookLink>
                : <EnrollButton lang={lang} slug={slug} label={t("start")} pendingLabel={t("starting")} />}
            </div>
          </div>
        </div>
      </header>

      <section aria-labelledby="about" className="space-y-2">
        <h2 id="about" className="text-xl font-extrabold">{t("about")}</h2>
        <p className="whitespace-pre-line text-fg-muted">{book.description}</p>
      </section>

      {started && <DownloadButton profileId={profile.id} editionId={book.editionId} />}

      <section aria-labelledby="mundarija" className="space-y-3">
        <h2 id="mundarija" className="text-xl font-extrabold">{t("contents")}</h2>
        {started && <p className="font-semibold text-fg-muted">{t("doneOf", { done, total: lessons.length })}</p>}
        {book.chapters.map((c, ci) => (
          <div key={c.id} className="pt-2">
            <h3 className="font-extrabold text-fg-muted">{ci + 1}. {c.title}</h3>
            <ol className="mt-3">
              {c.lessons.map((l, i) => {
                const p = progress?.get(l.id);
                const state = !started ? "preview" : p?.completedAt ? "done" : p?.unlockedAt ? "now" : "locked";
                const note = state === "done" ? (p?.bestScore == null ? t("stateDone") : t("stateScore", { pct: Math.round(p.bestScore * 100) }))
                  : state === "now" ? t("stateNow") : state === "locked" ? t("stateLocked") : null;
                const row = (
                  <>
                    <span aria-hidden="true" className={`pop relative grid size-12 shrink-0 place-items-center rounded-full border-2 font-extrabold ${NODE[state]}`}>
                      {state === "now" && <span className="absolute inset-0 animate-[ping-out_1.8s_ease-out_infinite] rounded-full bg-accent" />}
                      <span className="relative">{state === "done" ? <icons.check strokeWidth={3} /> : state === "locked" ? <icons.lock width={18} height={18} /> : lessons.indexOf(l) + 1}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-lg leading-snug font-extrabold ${state === "locked" ? "text-fg-muted" : ""}`}>{l.title}</span>
                      {note && <span className="block text-sm text-fg-muted">{note}</span>}
                    </span>
                    {l.pageRef && <span className="shrink-0 text-sm text-fg-muted">{t("page", { ref: l.pageRef })}</span>}
                  </>
                );
                const box = "flex items-center gap-4 rounded-card py-2 pr-3";
                return (
                  <li key={l.id} style={stagger(Math.min(i, 10))} className="relative pb-3 last:pb-0">
                    {i < c.lessons.length - 1 && <span aria-hidden="true" className={`absolute top-12 bottom-0 left-[1.4rem] w-1 ${state === "done" ? "bg-primary" : "bg-line"}`} />}
                    {state === "done" || state === "now"
                      ? <a href={`/${lang}/oqish?nashr=${book.editionId}&dars=${l.id}`} className={`relative ${box} transition-colors hover:bg-primary-soft`}>{row}</a>
                      : <div className={`relative ${box}`}>{row}</div>}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </section>

      {/* Who owns the book: shown to learners; the legal paperwork itself never leaves the admin panel. */}
      <section aria-labelledby="egasi" className="card space-y-4 p-5" data-testid="book-owner">
        <h2 id="egasi" className="text-xl font-extrabold">{t("ownerTitle")}</h2>
        {owners.map((h) => <HolderCard key={h.name} h={h} role={t("ownerRole")} site={t("website")} />)}
        {owners.length > 0 && <p className="text-xs text-fg-muted">{t("ownerNote")}</p>}
        {authors.length > 0 && (
          <div className="space-y-3 border-t pt-4">
            <h3 className="font-extrabold">{authors.length > 1 ? t("authorsTitle") : t("authorTitle")}</h3>
            {authors.map((h) => <HolderCard key={h.name} h={h} role={h.roles.map((r) => t(`role${r}` as never)).join(", ")} site={t("website")} />)}
          </div>
        )}
      </section>
    </div>
  );
}

const NODE = {
  done: "border-primary bg-primary text-primary-fg",
  now: "border-accent bg-accent text-accent-fg",
  locked: "border-line bg-surface-sunken text-fg-subtle",
  preview: "border-line bg-surface text-primary",
};

function HolderCard({ h, role, site }: { h: { name: string; bio: string | null; websiteUrl: string | null; logoUrl: string | null; country: string | null }; role: string; site: string }) {
  return (
    <div className="flex gap-3">
      {h.logoUrl
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={h.logoUrl} alt="" className="size-12 shrink-0 rounded-lg border object-contain" />
        : <div aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-lg bg-brand-50 text-lg font-black text-brand-700">{h.name.slice(0, 1)}</div>}
      <div className="min-w-0">
        <p className="font-bold">{h.name}{h.country && <span className="font-normal text-fg-muted"> · {h.country}</span>}</p>
        <p className="text-xs font-semibold text-fg-muted">{role}</p>
        {h.bio && <p className="mt-1 text-sm text-fg-muted">{h.bio}</p>}
        {h.websiteUrl && /^https?:\/\//.test(h.websiteUrl) && <a href={h.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-primary underline">{site}</a>}
      </div>
    </div>
  );
}
