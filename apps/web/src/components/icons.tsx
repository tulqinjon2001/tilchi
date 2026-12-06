import type { SVGProps } from "react";

const base: SVGProps<SVGSVGElement> = {
  width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
};
const P = (d: string) => (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d={d} /></svg>
);

export const icons = {
  home: P("M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"),
  kitoblar: P("M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 002 2h13"),
  takrorlash: P("M20 7H8a4 4 0 00-4 4v1M20 7l-3-3M20 7l-3 3M4 17h12a4 4 0 004-4v-1M4 17l3 3M4 17l3-3"),
  lugat: P("M5 4h14v16H5zM9 8h6M9 12h6M9 16h3"),
  suhbat: P("M21 12a8 8 0 01-11.5 7.2L4 20l1-4.5A8 8 0 1121 12z"),
  progress: P("M4 20V10M10 20V4M16 20v-7M22 20H2"),
  profile: P("M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0"),
} as const;
