export const SECTIONS = ["kitoblar", "takrorlash", "lugat", "suhbat", "progress"] as const;
export type Section = (typeof SECTIONS)[number];

export type NavItem = { key: "home" | Section | "profile"; href: (lang: string) => string };

const item = (key: NavItem["key"], href: NavItem["href"]): NavItem => ({ key, href });

/** Desktop sidebar: everything. */
export const SIDEBAR: NavItem[] = [
  item("home", (l) => `/${l}`),
  item("kitoblar", (l) => `/${l}/kitoblar`),
  item("takrorlash", (l) => `/${l}/takrorlash`),
  item("lugat", (l) => `/${l}/lugat`),
  item("suhbat", (l) => `/${l}/suhbat`),
  item("progress", (l) => `/${l}/progress`),
  item("profile", () => "/profil"),
];

/** Phone bottom tabs: five slots; Lug'at and Progress live in the sidebar and on the home screen. */
export const TABS: NavItem[] = [SIDEBAR[0]!, SIDEBAR[1]!, SIDEBAR[2]!, SIDEBAR[4]!, SIDEBAR[6]!];
