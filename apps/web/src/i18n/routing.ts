import { defineRouting } from "next-intl/routing";

// URL prefix is the learning language (/en/..., /ru/...); UI language is always uz-Latn.
export const LEARN_LANGS = ["en", "ru"] as const;
export type LearnLang = (typeof LEARN_LANGS)[number];

export const routing = defineRouting({ locales: LEARN_LANGS, defaultLocale: "en" });

/** Set by the app shell: the language last studied on this device. */
export const LAST_LANG_COOKIE = "tilchi-lang";
