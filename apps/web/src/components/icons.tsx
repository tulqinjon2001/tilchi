import type { ReactNode, SVGProps } from "react";

/** 24px line icons (Lucide-style geometry: 2px stroke, round caps). */
type IconProps = SVGProps<SVGSVGElement>;

const base: IconProps = {
  width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
};

const I = (...children: ReactNode[]) =>
  function Icon(p: IconProps) {
    return <svg {...base} {...p}>{children}</svg>;
  };

const path = (d: string, k?: string) => <path key={k ?? d} d={d} />;

export const icons = {
  home: I(
    path("M3 10a2 2 0 0 1 .7-1.53l7-6a2 2 0 0 1 2.6 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"),
    path("M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"),
  ),
  kitoblar: I(
    path("M12 7v14"),
    path("M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"),
  ),
  takrorlash: I(
    path("M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"),
    path("M21 3v5h-5"),
    path("M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"),
    path("M8 16H3v5"),
  ),
  lugat: I(
    path("m5 8 6 6"), path("m4 14 6-6 2-3"), path("M2 5h12"), path("M7 2h1"),
    path("m22 22-5-10-5 10"), path("M14 18h6"),
  ),
  suhbat: I(
    path("M7.9 20A9 9 0 1 0 4 16.1L2 22Z"),
    path("M8 12h.01"), path("M12 12h.01"), path("M16 12h.01"),
  ),
  progress: I(path("M3 3v16a2 2 0 0 0 2 2h16"), path("M18 17V9"), path("M13 17V5"), path("M8 17v-3")),
  profile: I(path("M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"), <circle key="c" cx="12" cy="7" r="4" />),
  flame: I(
    path("M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"),
  ),
  target: I(<circle key="a" cx="12" cy="12" r="10" />, <circle key="b" cx="12" cy="12" r="6" />, <circle key="c" cx="12" cy="12" r="2" />),
  headphones: I(
    path("M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"),
  ),
  sparkles: I(
    path("M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0l1.58 6.14a2 2 0 0 0 1.44 1.44l6.14 1.58a.5.5 0 0 1 0 .96l-6.14 1.58a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z"),
    path("M20 3v4"), path("M22 5h-4"),
  ),
  bookmark: I(path("m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z")),
  search: I(<circle key="c" cx="11" cy="11" r="8" />, path("m21 21-4.3-4.3")),
  clock: I(<circle key="c" cx="12" cy="12" r="10" />, path("M12 6v6l4 2")),
  play: I(path("M6 3 20 12 6 21Z")),
  plus: I(path("M5 12h14"), path("M12 5v14")),
  list: I(path("M8 6h13"), path("M8 12h13"), path("M8 18h13"), path("M3 6h.01"), path("M3 12h.01"), path("M3 18h.01")),
  x: I(path("M18 6 6 18"), path("m6 6 12 12")),
  check: I(path("M20 6 9 17l-5-5")),
  lock: I(<rect key="r" x="4" y="11" width="16" height="10" rx="2" />, path("M8 11V7a4 4 0 0 1 8 0v4")),
  settings: I(path("M4 7h10"), path("M18 7h2"), path("M4 17h2"), path("M10 17h10"), <circle key="a" cx="16" cy="7" r="2" />, <circle key="b" cx="8" cy="17" r="2" />),
  chevronRight: I(path("m9 18 6-6-6-6")),
  arrowRight: I(path("M5 12h14"), path("m12 5 7 7-7 7")),
  arrowLeft: I(path("m12 19-7-7 7-7"), path("M19 12H5")),
  phone: I(
    path("M13.83 16.57a1 1 0 0 0 1.21-.3l.36-.47A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.47.35a1 1 0 0 0-.29 1.23 14 14 0 0 0 6.39 6.39"),
  ),
  logOut: I(path("M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"), path("m16 17 5-5-5-5"), path("M21 12H9")),
  users: I(
    path("M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"), <circle key="c" cx="9" cy="7" r="4" />,
    path("M22 21v-2a4 4 0 0 0-3-3.87"), path("M16 3.13a4 4 0 0 1 0 7.75"),
  ),
  wifiOff: I(
    path("M12 20h.01"), path("M8.5 16.43a5 5 0 0 1 7 0"), path("M2 8.82a15 15 0 0 1 4.17-2.65"),
    path("M10.66 5c4.01-.36 8.14.9 11.34 3.76"), path("M16.85 11.25a10 10 0 0 1 2.22 1.68"),
    path("M5 13a10 10 0 0 1 5.24-2.76"), path("M2 2l20 20"),
  ),
} as const;

export type IconName = keyof typeof icons;
