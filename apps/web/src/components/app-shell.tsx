"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { SIDEBAR, TABS, type NavItem } from "./nav";
import { icons } from "./icons";
import { IconTile, type Tone } from "./icon-tile";
import { BrandLogo, BrandMark } from "./brand";
import { LanguageSwitcher } from "./language-switcher";
import { ProfileSwitcher, type ProfileLite } from "./profile-switcher";
import { SyncRunner } from "./sync-runner";

/** One color per section, shared with the home screen tiles. */
const TONE: Record<NavItem["key"], Tone> = {
  home: "teal", kitoblar: "violet", takrorlash: "orange", lugat: "green", suhbat: "blue", progress: "rose", profile: "amber",
};

function useActive(lang: string) {
  const pathname = usePathname();
  return (item: NavItem) => {
    const href = item.href(lang);
    return item.key === "home" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  };
}

/**
 * >= 1024px: sidebar on the left. Phone: top bar + bottom tabs with a raised center action (review).
 * The "O'quv xonasi" three-pane view is built on top of this shell later.
 */
export function AppShell({
  lang, profiles, currentProfileId, children,
}: { lang: string; profiles: ProfileLite[]; currentProfileId: string; children: ReactNode }) {
  const t = useTranslations("nav");
  const isActive = useActive(lang);

  return (
    <div className="bg-app min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
      <SyncRunner profileId={currentProfileId} />

      <aside className="hidden border-r border-line bg-surface/80 backdrop-blur lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-6 lg:px-4 lg:py-6">
        <Link href={`/${lang}`} className="px-2">
          <BrandLogo />
        </Link>
        <LanguageSwitcher lang={lang} />
        <nav aria-label={t("label")} className="flex flex-col gap-1">
          {SIDEBAR.map((item) => {
            const active = isActive(item);
            return (
              <Link
                key={item.key}
                href={item.href(lang)}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 items-center gap-3 rounded-button px-2 text-base transition-colors ${
                  active ? "bg-primary-soft font-extrabold text-primary-soft-fg" : "font-semibold text-fg-muted hover:bg-surface-sunken hover:text-fg"
                }`}
              >
                <IconTile icon={item.key} tone={TONE[item.key]} size="sm" />
                {t(item.key)}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto">
          <ProfileSwitcher profiles={profiles} currentId={currentProfileId} />
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-bg/75 px-4 py-2.5 backdrop-blur-md lg:hidden">
          <Link href={`/${lang}`} aria-label="Tilchi" className="shrink-0">
            <BrandMark tile className="size-9" />
          </Link>
          <LanguageSwitcher lang={lang} />
          <ProfileSwitcher profiles={profiles} currentId={currentProfileId} compact />
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-3 pb-32 sm:px-6 lg:px-10 lg:pt-10 lg:pb-10 xl:has-[[data-wide]]:max-w-[88rem] xl:has-[[data-wide]]:px-6">{children}</main>

        <nav
          aria-label={t("label")}
          className="fixed inset-x-0 bottom-0 z-10 rounded-t-[1.75rem] bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_-12px_oklch(0.35_0.06_250/0.25)] lg:hidden"
        >
          <ul className="grid grid-cols-5 items-end px-1">
            {TABS.map((item, i) => {
              const Icon = icons[item.key];
              const active = isActive(item);
              if (i === 2) {
                return (
                  <li key={item.key} className="flex justify-center">
                    <Link
                      href={item.href(lang)}
                      aria-current={active ? "page" : undefined}
                      className="-mt-6 flex flex-col items-center gap-1 pb-2 text-[11px] font-extrabold text-primary"
                    >
                      <span className="grid size-14 place-items-center rounded-full bg-hero text-white shadow-[0_8px_20px_-6px_oklch(0.44_0.074_206.4/0.7)] ring-4 ring-surface transition active:scale-95">
                        <Icon width={26} height={26} strokeWidth={2.3} />
                      </span>
                      {t(item.key)}
                    </Link>
                  </li>
                );
              }
              return (
                <li key={item.key}>
                  <Link
                    href={item.href(lang)}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
                      active ? "font-extrabold text-primary" : "font-semibold text-fg-subtle hover:text-fg"
                    }`}
                  >
                    <Icon width={24} height={24} strokeWidth={active ? 2.4 : 2} />
                    {t(item.key)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
