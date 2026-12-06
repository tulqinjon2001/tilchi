"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { SIDEBAR, TABS, type NavItem } from "./nav";
import { icons } from "./icons";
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
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <SyncRunner profileId={currentProfileId} />

      <aside className="hidden border-r lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-6 lg:p-4">
        <Link href={`/${lang}`} className="flex items-center gap-2 text-lg font-semibold">
          <img src="/icons/tilchi-ilova-belgisi.svg" alt="" width={32} height={32} /> Tilchi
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
                className={`flex items-center gap-3 rounded-lg px-3 py-2 ${active ? "bg-[#065e67]/10 font-medium text-[#065e67]" : "text-neutral-700 hover:bg-neutral-100"}`}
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
        <header className="sticky top-0 z-10 flex items-center justify-between border-b bg-white/95 px-4 py-2 backdrop-blur lg:hidden">
          <Link href={`/${lang}`} aria-label="Tilchi">
            <img src="/icons/tilchi-ilova-belgisi.svg" alt="" width={32} height={32} />
          </Link>
          <LanguageSwitcher lang={lang} />
          <ProfileSwitcher profiles={profiles} currentId={currentProfileId} />
        </header>

        <main className="flex-1 p-4 pb-24 lg:p-8">{children}</main>

        <nav
          aria-label={t("label")}
          className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          {TABS.map((item) => {
            const Icon = icons[item.key];
            const active = isActive(item);
            return (
              <Link
                key={item.key}
                href={item.href(lang)}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${active ? "text-[#065e67]" : "text-neutral-500"}`}
              >
                <Icon /> {t(item.key)}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
