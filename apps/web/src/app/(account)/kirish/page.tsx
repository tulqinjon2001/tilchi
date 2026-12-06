import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSession } from "@/server/auth/session";
import { googleEnabled } from "@/server/auth";
import { BrandLogo } from "@/components/brand";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (await getSession()) redirect("/profillar");
  const t = await getTranslations("app");
  const points = t("heroPoints").split(" · ");

  return (
    <div className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="relative overflow-hidden bg-brand-700 px-6 pt-8 pb-14 text-white sm:px-10 lg:flex lg:flex-col lg:justify-between lg:p-14">
        <BrandLogo inverted />
        <div className="relative z-10 mt-10 max-w-md lg:mt-0">
          <h1 className="text-3xl leading-tight font-black sm:text-4xl lg:text-5xl">{t("heroTitle")}</h1>
          <ul className="mt-5 flex flex-wrap gap-2">
            {points.map((p) => (
              <li key={p} className="rounded-full bg-white/12 px-3 py-1 text-sm font-semibold text-brand-50">
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative z-10 hidden text-sm text-brand-100 lg:block">{t("tagline")}</p>
        <HeroBars />
      </section>

      <section className="relative z-10 -mt-7 flex flex-1 flex-col rounded-t-sheet bg-bg px-6 pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-10 lg:mt-0 lg:items-center lg:justify-center lg:rounded-none">
        <div className="mx-auto w-full max-w-sm">
          <LoginForm googleEnabled={googleEnabled} />
        </div>
      </section>
    </div>
  );
}

/** The logo's three rising bars, enlarged as a quiet background motif. */
function HeroBars() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 200"
      className="pointer-events-none absolute -right-6 -bottom-6 w-48 opacity-90 sm:w-60 lg:right-10 lg:bottom-10 lg:w-80"
    >
      <rect x="0" y="110" width="52" height="90" rx="26" fill="white" fillOpacity="0.08" />
      <rect x="80" y="60" width="52" height="140" rx="26" fill="white" fillOpacity="0.12" />
      <rect x="160" y="0" width="52" height="200" rx="26" fill="#f2a93b" />
    </svg>
  );
}
