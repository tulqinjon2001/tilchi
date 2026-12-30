import { Inter, Rubik, Onest } from "next/font/google";

/**
 * App font: variable, covers Uzbek ʻ (U+02BB), ʼ (U+02BC) and Cyrillic.
 * Not Nunito: its ʻ is 8px wide at 16px (vs ~3.5px apostrophe), so "oʻqish" reads as "o ʻ qish".
 * Onest's ʻ is 4.2px — sits tight against o/g.
 */
export const onest = Onest({
  subsets: ["latin", "cyrillic"],
  variable: "--font-onest",
  display: "swap",
  fallback: ["system-ui", "Roboto", "Noto Sans", "Arial", "sans-serif"],
});

/** Admin/CMS font: neutral and dense for tables. */
export const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
  display: "swap",
  preload: false,
});

/** Only for Russian words with a stress mark: Onest and Inter put U+0301 beside the vowel, Rubik above it. */
export const rubik = Rubik({
  subsets: ["cyrillic"],
  variable: "--font-rubik",
  display: "swap",
  preload: false,
});
