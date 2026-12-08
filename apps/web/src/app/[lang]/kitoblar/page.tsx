import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { IconTile } from "@/components/icon-tile";
import { listPublishedBooks } from "@/server/catalog/public";

const LEVELS = ["A0", "A1", "A2", "B1", "B2", "C1"];

export default async function BooksPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ daraja?: string }> }) {
  const { lang } = await params;
  const { daraja } = await searchParams;
  const t = await getTranslations("catalog");
  const all = await listPublishedBooks(lang);
  const level = LEVELS.includes(daraja ?? "") ? daraja! : null;
  const idx = (l: string) => LEVELS.indexOf(l);
  const books = level ? all.filter((b) => idx(b.levelFrom) <= idx(level) && idx(level) <= idx(b.levelTo)) : all;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[1.75rem] leading-tight font-black">{t("title")}</h1>
        <p className="mt-1 font-medium text-fg-muted">{t("subtitle")}</p>
      </header>

      <p className="text-sm">
        <Link href={`/${lang}/daraja`} className="font-semibold text-brand-700 underline">{t("placement")}</Link>
      </p>

      <nav aria-label={t("level")} className="flex flex-wrap gap-2">
        {[null, ...LEVELS].map((l) => (
          <Link key={l ?? "all"} href={l ? `?daraja=${l}` : `/${lang}/kitoblar`} aria-current={l === level ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-sm font-semibold ${l === level ? "border-transparent bg-brand-600 text-white" : "bg-surface"}`}>
            {l ?? t("all")}
          </Link>
        ))}
      </nav>

      {books.length === 0 ? (
        <p className="card px-5 py-10 text-center text-fg-muted">{t("empty")}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {books.map((b) => (
            <li key={b.slug}>
              <Link href={`/${lang}/kitoblar/${b.slug}`} className="card flex h-full gap-4 p-4 transition hover:shadow-card">
                {b.coverUrl
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={b.coverUrl} alt="" className="h-28 w-20 shrink-0 rounded-lg border object-cover" />
                  : <div className="grid h-28 w-20 shrink-0 place-items-center rounded-lg bg-brand-50"><IconTile icon="kitoblar" tone="violet" size="lg" /></div>}
                <div className="min-w-0 space-y-1">
                  <h2 className="text-lg leading-snug font-extrabold">{b.title}</h2>
                  {b.subtitle && <p className="text-sm text-fg-muted">{b.subtitle}</p>}
                  <p className="text-xs font-semibold text-fg-muted">
                    {b.levelFrom}–{b.levelTo} · {t("lessons", { n: b.lessonCount })}
                  </p>
                  {b.authors.length > 0 && <p className="truncate text-xs text-fg-muted">{t("by", { names: b.authors.join(", ") })}</p>}
                  {b.owner && <p className="truncate text-xs text-fg-muted">{t("owner")}: {b.owner}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
