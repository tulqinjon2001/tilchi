import type { IconName } from "./icons";

export const SECTIONS = ["kitoblar", "takrorlash", "lugat", "suhbat", "progress"] as const;
export type Section = (typeof SECTIONS)[number];

/** The five places of the app; the same on a phone and on a computer. */
export type NavItem = {
  key: "home" | "kitoblar" | "sozlar" | "suhbat" | "men";
  icon: IconName;
  href: (lang: string) => string;
  /** Pages that belong to this place. */
  owns: (lang: string) => string[];
};

export const NAV: NavItem[] = [
  { key: "home", icon: "home", href: (l) => `/${l}`, owns: () => [] },
  { key: "kitoblar", icon: "kitoblar", href: (l) => `/${l}/kitoblar`, owns: (l) => [`/${l}/kitoblar`] },
  { key: "sozlar", icon: "lugat", href: (l) => `/${l}/lugat`, owns: (l) => [`/${l}/lugat`, `/${l}/takrorlash`, `/${l}/grammatika`] },
  { key: "suhbat", icon: "suhbat", href: (l) => `/${l}/suhbat`, owns: (l) => [`/${l}/suhbat`] },
  { key: "men", icon: "profile", href: (l) => `/${l}/progress`, owns: (l) => [`/${l}/progress`, "/profil"] },
];

const inside = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

/** Index in NAV of the place this page belongs to, or -1. */
export const activeIndex = (pathname: string, lang: string) =>
  NAV.findIndex((n) => pathname === n.href(lang) || n.owns(lang).some((p) => inside(pathname, p)));

/** A lesson, a review and a drill fill the screen on their own: no menu to wander off to. */
export const isFocusPage = (pathname: string) => /^\/[^/]+\/(oqish|takrorlash|mashq)\/?$/.test(pathname);
