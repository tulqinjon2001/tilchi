"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { LEARN_LANGS } from "@/i18n/routing";

/** Switches the learning language, keeping the rest of the path (/en/kitoblar -> /ru/kitoblar). */
export function LanguageSwitcher({ lang }: { lang: string }) {
  const t = useTranslations("languages");
  const pathname = usePathname();
  const rest = pathname.split("/").slice(2).join("/");
  return (
    <div role="group" aria-label={t("label")} className="inline-flex w-fit rounded-lg border p-0.5 text-sm">
      {LEARN_LANGS.map((code) => (
        <Link
          key={code}
          href={`/${code}${rest ? `/${rest}` : ""}`}
          aria-current={code === lang ? "true" : undefined}
          className={`rounded-md px-3 py-1 ${code === lang ? "bg-[#065e67] text-white" : "text-neutral-700"}`}
        >
          {t(code)}
        </Link>
      ))}
    </div>
  );
}
