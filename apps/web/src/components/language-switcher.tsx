"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { LEARN_LANGS } from "@/i18n/routing";

const FLAG: Record<string, string> = { en: "EN", ru: "RU" };

/** Switches the learning language, keeping the rest of the path (/en/kitoblar -> /ru/kitoblar). */
export function LanguageSwitcher({ lang }: { lang: string }) {
  const t = useTranslations("languages");
  const pathname = usePathname();
  const rest = pathname.split("/").slice(2).join("/");
  return (
    <div role="group" aria-label={t("label")} className="inline-flex w-fit rounded-full bg-surface-sunken p-1 text-sm">
      {LEARN_LANGS.map((code) => {
        const active = code === lang;
        return (
          <Link
            key={code}
            href={`/${code}${rest ? `/${rest}` : ""}`}
            aria-current={active ? "true" : undefined}
            className={`flex min-h-9 items-center gap-1.5 rounded-full px-3.5 font-bold transition-colors ${
              active ? "bg-surface text-primary shadow-card" : "text-fg-muted hover:text-fg"
            }`}
          >
            <span className="text-caption font-black opacity-60" aria-hidden="true">
              {FLAG[code]}
            </span>
            {t(code)}
          </Link>
        );
      })}
    </div>
  );
}
