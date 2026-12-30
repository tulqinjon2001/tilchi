"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { stagger } from "@/lib/stagger";
import { spoken, wordAt, type DialogLine } from "@/lib/player/dialog";
import { speakText } from "@/lib/speak";

/** A conversation as chat bubbles. Tap one to hear it, or play them all; the word being said lights up. */
export function Dialog({ lines, lang }: { lines: DialogLine[]; lang: string }) {
  const t = useTranslations("reader");
  const [now, setNow] = useState<{ line: number; word: number } | null>(null);
  const [all, setAll] = useState(false);
  const playing = useRef<AbortController | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const first = lines[0]!.who;

  useEffect(() => () => playing.current?.abort(), []);

  async function play(which: number[]) {
    playing.current?.abort();
    const mine = (playing.current = new AbortController());
    setAll(which.length > 1);
    for (const i of which) {
      if (mine.signal.aborted) return;
      setNow({ line: i, word: -1 });
      if (which.length > 1) list.current?.children[i]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      const text = lines[i]!.text;
      await speakText(spoken(text), lang, mine.signal, (at) => { if (!mine.signal.aborted) setNow({ line: i, word: wordAt(text, at) }); });
    }
    if (mine.signal.aborted) return;
    setNow(null);
    setAll(false);
  }
  function stop() {
    playing.current?.abort();
    setNow(null);
    setAll(false);
  }

  return (
    <div className="space-y-4">
      <button type="button" className="btn btn-secondary" onClick={() => (all ? stop() : void play(lines.map((_, i) => i)))}>
        <span aria-hidden="true" className="eq" data-on={all}><i /><i /><i /></span>{t(all ? "stop" : "playAll")}
      </button>
      <ul ref={list} className="space-y-3">
        {lines.map((l, i) => {
          const mine = l.who !== first, on = now?.line === i;
          return (
            <li key={i} style={stagger(i)} className={`flex flex-col ${mine ? "from-right items-end" : "from-left items-start"}`}>
              {lines[i - 1]?.who !== l.who && <span lang={lang} className="mb-1 px-2 text-sm font-semibold text-fg-muted">{spoken(l.who)}</span>}
              <button type="button" lang={lang} onClick={() => void play([i])} aria-label={t("listenTo", { text: spoken(l.text) })}
                className={`flex max-w-[88%] items-center gap-3 rounded-[1.35rem] px-4 py-3 text-left text-prompt font-semibold transition-transform duration-300 ease-spring active:scale-[0.98] ${on ? "scale-[1.02]" : ""} ${mine ? "rounded-br-md bg-hero text-white" : "rounded-bl-md border border-line bg-surface"}`}>
                <span>
                  {l.text.split(/\s+/).map((w, j) => (
                    <span key={j}>{j > 0 && " "}<span className={`-mx-0.5 rounded-md px-0.5 ${w.includes("\u0301") ? "font-stress" : ""} ${on && now.word === j ? "bg-accent text-accent-fg" : ""}`}>{w}</span></span>
                  ))}
                </span>
                <span aria-hidden="true" className={`eq ${mine ? "text-white/70" : "text-primary/60"}`} data-on={on}><i /><i /><i /></span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
