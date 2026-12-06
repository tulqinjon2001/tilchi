import { useTranslations } from "next-intl";

export function ComingSoon({ title }: { title: string }) {
  const t = useTranslations("shell");
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black">{title}</h1>
      <div className="card flex flex-col items-center gap-4 px-6 py-12 text-center">
        <svg viewBox="0 0 120 80" className="w-28" aria-hidden="true">
          <rect x="10" y="44" width="22" height="30" rx="11" fill="var(--color-brand-200)" />
          <rect x="49" y="26" width="22" height="48" rx="11" fill="var(--color-brand-400)" />
          <rect x="88" y="6" width="22" height="68" rx="11" fill="var(--color-sun-400)" />
        </svg>
        <p className="max-w-xs text-fg-muted">{t("soon")}</p>
      </div>
    </div>
  );
}
