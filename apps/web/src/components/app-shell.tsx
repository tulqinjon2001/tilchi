"use client";
import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { CALM_SCRIPT } from "@/lib/motion";
import { LAST_LANG_COOKIE } from "@/i18n/routing";
import { activeIndex, isFocusPage, NAV } from "./nav";
import { icons } from "./icons";
import { BrandLogo, BrandMark } from "./brand";
import { LanguageSwitcher } from "./language-switcher";
import { ProfileSwitcher, type ProfileLite } from "./profile-switcher";
import { SyncRunner } from "./sync-runner";

/**
 * >= 1024px: sidebar on the left. Phone: top bar + five bottom tabs. A lesson and a review
 * ("focus" pages) take the whole screen and bring their own way out.
 */
export function AppShell({
  lang, profiles, currentProfileId, children,
}: { lang: string; profiles: ProfileLite[]; currentProfileId: string; children: ReactNode }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const active = activeIndex(pathname, lang);
  const focus = isFocusPage(pathname);

  // Pages without a language in their address (settings) keep the one last studied.
  useEffect(() => {
    if (pathname.split("/")[1] === lang) document.cookie = `${LAST_LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
  }, [pathname, lang]);

  return (
    // The script may add a class before React arrives.
    <div id="app" className="bg-app min-h-dvh" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: CALM_SCRIPT }} />
      <SyncRunner profileId={currentProfileId} />

      <div className={focus ? undefined : "lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]"}>
        {!focus && (
          <aside className="hidden border-r border-line lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-6 lg:px-4 lg:py-6">
            <Link href={`/${lang}`} className="px-2"><BrandLogo /></Link>
            <LanguageSwitcher lang={lang} />
            <nav aria-label={t("label")} className="relative flex flex-col gap-1">
              {active >= 0 && (
                <span aria-hidden="true" className="absolute inset-x-0 top-0 h-12 rounded-button bg-primary-soft transition-transform duration-500 ease-spring"
                  style={{ transform: `translateY(${active * 3.25}rem)` }} />
              )}
              {NAV.map((item, i) => {
                const Icon = icons[item.icon];
                return (
                  <Link key={item.key} href={item.href(lang)} aria-current={i === active ? "page" : undefined}
                    className={`relative flex h-12 items-center gap-3 rounded-button px-3.5 transition-colors ${i === active ? "font-extrabold text-primary-soft-fg" : "font-semibold text-fg-muted hover:text-fg"}`}>
                    <Icon strokeWidth={i === active ? 2.4 : 2} />
                    {t(item.key)}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-auto"><ProfileSwitcher profiles={profiles} currentId={currentProfileId} /></div>
          </aside>
        )}

        <div className="flex min-h-dvh min-w-0 flex-col">
          {!focus && (
            <header className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-bg/85 px-4 py-2.5 backdrop-blur-md lg:hidden">
              <Link href={`/${lang}`} aria-label="Tilchi" className="shrink-0"><BrandMark tile className="size-9" /></Link>
              <LanguageSwitcher lang={lang} />
              <ProfileSwitcher profiles={profiles} currentId={currentProfileId} compact />
            </header>
          )}

          <main className={focus
            ? "mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 sm:px-6 xl:has-[[data-wide]]:max-w-[88rem]"
            : "mx-auto w-full max-w-4xl flex-1 overflow-x-clip px-4 pt-3 pb-32 sm:px-6 lg:px-10 lg:pt-10 lg:pb-10"}>
            {children}
          </main>

          {!focus && (
            <nav aria-label={t("label")} className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface px-2 pb-[env(safe-area-inset-bottom)] lg:hidden">
              <ul className="relative grid grid-cols-5">
                {active >= 0 && (
                  <li aria-hidden="true" className="absolute top-2 left-0 flex w-1/5 justify-center transition-transform duration-500 ease-spring" style={{ transform: `translateX(${active * 100}%)` }}>
                    <span className="h-8 w-14 rounded-full bg-primary-soft" />
                  </li>
                )}
                {NAV.map((item, i) => {
                  const Icon = icons[item.icon];
                  return (
                    <li key={item.key} className="relative">
                      <Link href={item.href(lang)} aria-current={i === active ? "page" : undefined}
                        className={`flex h-[4.25rem] flex-col items-center gap-1.5 pt-3 text-xs transition-colors ${i === active ? "font-extrabold text-primary" : "font-semibold text-fg-muted"}`}>
                        <Icon width={24} height={24} strokeWidth={i === active ? 2.4 : 2} />
                        {t(item.key)}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
