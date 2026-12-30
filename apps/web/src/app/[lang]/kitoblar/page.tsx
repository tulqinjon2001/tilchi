import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Shelf } from "@/components/catalog/shelf";
import { icons } from "@/components/icons";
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
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="text-[1.75rem] leading-tight font-black">{t("title")}</h1>
        <Link href={`/${lang}/daraja`} className="text-sm font-semibold text-primary underline">{t("placement")}</Link>
      </header>

      <nav aria-label={t("level")} className="flex flex-wrap gap-2">
        {[null, ...LEVELS].map((l) => (
          <Link key={l ?? "all"} href={l ? `?daraja=${l}` : `/${lang}/kitoblar`} aria-current={l === level ? "page" : undefined}
            className={`grid min-h-11 min-w-11 place-items-center rounded-full border px-4 text-sm font-bold transition-colors ${l === level ? "border-primary bg-primary text-primary-fg" : "border-line bg-surface hover:border-primary"}`}>
            {l ?? t("all")}
          </Link>
        ))}
      </nav>

      {books.length === 0
        ? <p className="card px-5 py-10 text-center text-fg-muted">{t("empty")}</p>
        : <Shelf key={level ?? "all"} lang={lang} books={books} />}

      {books.length > 1 && (
        <section aria-labelledby="hammasi">
          <h2 id="hammasi" className="text-xl font-extrabold">{t("list")}</h2>
          <ul className="card mt-3 divide-y divide-line">
            {books.map((b) => (
              <li key={b.slug}>
                <Link href={`/${lang}/kitoblar/${b.slug}`} className="group flex items-center gap-4 p-4">
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold group-hover:text-primary">{b.title}</span>
                    <span className="block text-sm text-fg-muted">
                      {b.levelFrom}–{b.levelTo} · {t("lessons", { n: b.lessonCount })}
                      {b.authors.length > 0 && <> · {t("by", { names: b.authors.join(", ") })}</>}
                      {b.owner && <> · {t("owner")}: {b.owner}</>}
                    </span>
                  </span>
                  <icons.chevronRight className="shrink-0 text-fg-subtle" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
