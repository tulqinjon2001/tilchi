"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { pronounce } from "@/lib/speak";

export function AudioPlayer({ src }: { src: string }) {
  const t = useTranslations("reader");
  const [broken, setBroken] = useState(false);
  if (broken) return <p className="text-sm text-fg-muted">{t("audioMissing")}</p>;
  return <audio controls preload="metadata" src={src} className="w-full" onError={() => setBroken(true)} />;
}

export function SpeakButton({ text, audioUrl, lang }: { text: string; audioUrl?: string | null; lang: string }) {
  const t = useTranslations("reader");
  return (
    <button
      type="button"
      onClick={() => pronounce(audioUrl, text, lang)}
      aria-label={t("listenTo", { text })}
      className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-soft-fg transition active:scale-95"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" />
      </svg>
    </button>
  );
}
