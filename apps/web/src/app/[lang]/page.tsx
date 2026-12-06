import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireProfile } from "@/server/auth/session";
import { icons } from "@/components/icons";

export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const { profile } = await requireProfile();
  const t = await getTranslations("home");
  const nav = await getTranslations("nav");

  const quick = [
    { key: "lugat", tone: "bg-info-soft text-info-soft-fg" },
    { key: "suhbat", tone: "bg-accent-soft text-accent-text" },
    { key: "progress", tone: "bg-success-soft text-success-soft-fg" },
  ] as const;

  return (
    <div className="space-y-8">
      <header>
        <p className="font-bold text-fg-muted">{t("greeting", { name: profile.name })}</p>
        <h1 className="mt-1 text-3xl font-black">{t("title")}</h1>
      </header>

      {/* "Bugun" card: one clear next step. With no book yet, the step is choosing one. */}
      <section
        aria-labelledby="today"
        className="relative overflow-hidden rounded-card bg-brand-700 p-6 text-white shadow-card sm:p-8"
      >
        <BooksArt />
        <div className="relative max-w-md">
          <p id="today" className="text-caption font-black tracking-widest text-brand-100 uppercase">
            {t("todayLabel")}
          </p>
          <h2 className="mt-2 pr-16 text-title font-black sm:pr-0">{t("empty")}</h2>
          <p className="mt-2 text-brand-50">{t("emptyHint")}</p>
          <Link href={`/${lang}/kitoblar`} className="btn btn-accent mt-6 w-full sm:w-auto sm:px-8">
            {t("chooseBook")}
            <svg viewBox="0 0 20 20" className="size-5" fill="currentColor" aria-hidden="true">
              <path d="M11.3 4.3l5 5a1 1 0 010 1.4l-5 5-1.4-1.4 3.3-3.3H4v-2h9.2L9.9 5.7l1.4-1.4z" />
            </svg>
          </Link>
        </div>
      </section>

      <section aria-labelledby="quick">
        <h2 id="quick" className="text-lg font-extrabold">
          {t("quickLinks")}
        </h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-3">
          {quick.map(({ key, tone }) => {
            const Icon = icons[key];
            return (
              <li key={key}>
                <Link
                  href={`/${lang}/${key}`}
                  className="card flex min-h-16 items-center gap-3 p-3 transition hover:-translate-y-0.5"
                >
                  <span className={`grid size-11 place-items-center rounded-control ${tone}`}>
                    <Icon />
                  </span>
                  <span className="flex-1 font-extrabold">{nav(key)}</span>
                  <svg viewBox="0 0 20 20" className="size-5 text-fg-subtle" fill="currentColor" aria-hidden="true">
                    <path d="M7.3 4.3L13 10l-5.7 5.7-1.4-1.4L10.2 10 5.9 5.7l1.4-1.4z" />
                  </svg>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/** Stacked books with the logo's amber bar as a bookmark. Decorative. */
function BooksArt() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 160 140"
      className="pointer-events-none absolute -top-3 -right-6 w-28 opacity-60 sm:top-auto sm:right-6 sm:bottom-4 sm:w-48 sm:opacity-95"
    >
      <rect x="18" y="96" width="124" height="26" rx="8" fill="white" fillOpacity="0.14" />
      <rect x="30" y="66" width="104" height="26" rx="8" fill="white" fillOpacity="0.22" />
      <rect x="22" y="36" width="112" height="26" rx="8" fill="white" />
      <rect x="40" y="45" width="56" height="8" rx="4" fill="#065e67" fillOpacity="0.25" />
      <rect x="108" y="20" width="12" height="52" rx="4" fill="#f2a93b" />
    </svg>
  );
}
