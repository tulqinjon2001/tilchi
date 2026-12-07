import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { DownloadButton } from "@/components/download-button";
import { EnrollButton } from "@/components/enroll-button";
import { IconTile } from "@/components/icon-tile";
import { requireProfile } from "@/server/auth/session";
import { enrolledEditionIds } from "@/server/catalog/enroll";
import { getPublishedBook } from "@/server/catalog/public";

export default async function BookPage({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params;
  const t = await getTranslations("catalog");
  const book = await getPublishedBook(lang, slug);
  if (!book) notFound();
  const { profile } = await requireProfile();
  const started = (await enrolledEditionIds(profile.id)).has(book.editionId);
  const owners = book.holders.filter((h) => h.kind === "owner");
  const authors = book.holders.filter((h) => h.kind === "author");

  return (
    <div className="space-y-8">
      <Link href={`/${lang}/kitoblar`} className="text-sm font-semibold text-brand-700 underline">← {t("back")}</Link>

      <header className="flex gap-5">
        {book.coverUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={book.coverUrl} alt="" className="h-40 w-28 shrink-0 rounded-xl border object-cover shadow-card" />
          : <div className="grid h-40 w-28 shrink-0 place-items-center rounded-xl bg-brand-50"><IconTile icon="kitoblar" tone="violet" size="lg" /></div>}
        <div className="min-w-0 space-y-2">
          <h1 className="text-[1.75rem] leading-tight font-black">{book.title}</h1>
          {book.subtitle && <p className="font-medium text-fg-muted">{book.subtitle}</p>}
          <p className="text-sm font-semibold text-fg-muted">
            {book.levelFrom}–{book.levelTo} · {t("lessons", { n: book.lessonCount })} · {t("edition", { name: book.editionName, year: book.year ? `, ${book.year}` : "" })}
          </p>
          {book.authors.length > 0 && <p className="text-sm text-fg-muted">{t("by", { names: book.authors.join(", ") })}</p>}
          <div className="pt-2">
            {started
              ? <a href={`/${lang}/oqish?nashr=${book.editionId}`} className="btn btn-primary w-full sm:w-auto">{t("continue")}</a>
              : <EnrollButton lang={lang} slug={slug} label={t("start")} pendingLabel={t("starting")} />}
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
        {book.chapters.map((c, ci) => (
          <div key={c.id} className="card p-4">
            <h3 className="font-extrabold">{ci + 1}. {c.title}</h3>
            <ol className="mt-2 space-y-1 text-sm">
              {c.lessons.map((l) => (
                <li key={l.id} className="flex justify-between gap-3">
                  {started
                    ? <a href={`/${lang}/oqish?nashr=${book.editionId}&dars=${l.id}`} className="font-semibold text-brand-700 underline">{l.title}</a>
                    : <span>{l.title}</span>}
                  {l.pageRef && <span className="shrink-0 text-fg-muted">{t("page", { ref: l.pageRef })}</span>}
                </li>
              ))}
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
        {h.websiteUrl && /^https?:\/\//.test(h.websiteUrl) && <a href={h.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-brand-700 underline">{site}</a>}
      </div>
    </div>
  );
}
