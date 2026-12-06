"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { SIDEBAR, TABS, type NavItem } from "./nav";
import { icons } from "./icons";
import { BrandLogo, BrandMark } from "./brand";
import { LanguageSwitcher } from "./language-switcher";
import { ProfileSwitcher, type ProfileLite } from "./profile-switcher";
import { SyncRunner } from "./sync-runner";

function useActive(lang: string) {
  const pathname = usePathname();
  return (item: NavItem) => {
    const href = item.href(lang);
    return item.key === "home" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  };
}

/**
 * >= 1024px: sidebar on the left. Phone: top bar + bottom tabs.
 * The "O'quv xonasi" three-pane view is built on top of this shell later.
 */
export function AppShell({
  lang, profiles, currentProfileId, children,
}: { lang: string; profiles: ProfileLite[]; currentProfileId: string; children: ReactNode }) {
  const t = useTranslations("nav");
  const isActive = useActive(lang);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
      <SyncRunner profileId={currentProfileId} />

      <aside className="hidden border-r border-line bg-surface lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-6 lg:px-4 lg:py-6">
        <Link href={`/${lang}`} className="px-2">
          <BrandLogo />
        </Link>
        <LanguageSwitcher lang={lang} />
        <nav aria-label={t("label")} className="flex flex-col gap-1">
          {SIDEBAR.map((item) => {
            const Icon = icons[item.key];
            const active = isActive(item);
            return (
              <Link
                key={item.key}
                href={item.href(lang)}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 items-center gap-3 rounded-button px-3 text-base transition-colors ${
                  active
                    ? "bg-primary-soft font-extrabold text-primary-soft-fg"
                    : "font-semibold text-fg-muted hover:bg-surface-sunken hover:text-fg"
                }`}
              >
                <Icon /> {t(item.key)}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto">
          <ProfileSwitcher profiles={profiles} currentId={currentProfileId} />
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-bg/90 px-4 py-2.5 backdrop-blur lg:hidden">
          <Link href={`/${lang}`} aria-label="Tilchi" className="shrink-0">
            <BrandMark tile className="size-9" />
          </Link>
          <LanguageSwitcher lang={lang} />
          <ProfileSwitcher profiles={profiles} currentId={currentProfileId} compact />
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-5 pb-28 sm:px-6 lg:px-10 lg:pt-10 lg:pb-10">{children}</main>

        <nav
          aria-label={t("label")}
          className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        >
          {TABS.map((item) => {
            const Icon = icons[item.key];
            const active = isActive(item);
            return (
              <Link
                key={item.key}
                href={item.href(lang)}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] ${
                  active ? "font-extrabold text-primary-soft-fg" : "font-semibold text-fg-muted"
                }`}
              >
                <span
                  className={`grid h-8 w-14 place-items-center rounded-full transition-colors ${active ? "bg-primary-soft" : ""}`}
                >
                  <Icon />
                </span>
                {t(item.key)}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
