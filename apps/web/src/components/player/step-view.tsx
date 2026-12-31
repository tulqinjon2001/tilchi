"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { z } from "zod";
import type { publicPayload } from "@tilchi/content-schema";
import type { EditionContent, OfflineLesson } from "@/lib/content-types";
import { stagger } from "@/lib/stagger";
import { parseDialog } from "@/lib/player/dialog";
import { AudioPlayer, SpeakButton } from "./audio";
import { Dialog } from "./dialog";
import { Exercise, Quiz, type Where } from "./graded";
import { Markdown } from "./markdown";
import { SpeakCheck } from "./speak";
import { Stressed } from "./stressed";

type P = { [K in keyof typeof publicPayload]: z.infer<(typeof publicPayload)[K]> };

export function StepView({ content, lesson, step, where }: {
  content: EditionContent;
  lesson: OfflineLesson;
  step: OfflineLesson["steps"][number];
  where: Where;
}) {
  const t = useTranslations("reader");
  const lang = content.languageCode;

  switch (step.type) {
    case "material": {
      const p = step.payload as P["material"];
      const dialog = p.text ? parseDialog(p.text) : null;
      if (dialog) {
        return (
          <>
            <Dialog lines={dialog} lang={lang} />
            <StepView content={content} lesson={lesson} step={{ ...step, payload: { ...p, text: undefined } }} where={where} />
          </>
        );
      }
      return (
        <div className="space-y-4">
          {p.pageRef && <p className="text-sm font-semibold text-fg-muted">{t("page", { ref: p.pageRef })}</p>}
          {p.text && <p lang={lang} className="whitespace-pre-line text-lesson"><Stressed text={p.text} /></p>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.images?.map((img) => <img key={img.url} src={img.url} alt={img.alt ?? ""} className="w-full rounded-card border" />)}
          {p.audioUrl && <AudioPlayer src={p.audioUrl} />}
        </div>
      );
    }
    case "explain": {
      const p = step.payload as P["explain"];
      return (
        <div className="space-y-3">
          {p.offTextbook && <p className="inline-block rounded-full bg-accent-soft px-3 py-1 text-sm font-bold text-accent-text">{t("offTextbook")}</p>}
          <Markdown text={p.markdown} />
        </div>
      );
    }
    case "vocab": {
      const p = step.payload as P["vocab"];
      const listed = content.words.filter((w) => p.wordIds.includes(w.id));
      const words = listed.length ? listed : content.words.filter((w) => lesson.wordIds.includes(w.id));
      return (
        <ul className="space-y-2">
          {words.map((w, i) => (
            <li key={w.id} style={stagger(i)} className="card rise flex items-center gap-3 p-3">
              <SpeakButton text={w.lemma} audioUrl={w.audioUrl} lang={lang} />
              <div className="min-w-0">
                <p><span lang={lang} className="text-lesson font-extrabold">{w.lemma}</span> <span className="text-fg-muted">— {w.translation}</span></p>
                {w.example && <p lang={lang} className="text-sm text-fg-muted">{w.example}</p>}
              </div>
            </li>
          ))}
        </ul>
      );
    }
    case "grammar": {
      const p = step.payload as P["grammar"];
      return (
        <div className="space-y-4">
          <Markdown text={p.rule} />
          {p.table && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead><tr>{p.table.head.map((h, i) => <th key={i} className="border-2 border-line bg-surface-sunken p-2">{h}</th>)}</tr></thead>
                <tbody>{p.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="border-2 border-line p-2"><Stressed text={c} /></td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
          {p.examples && p.examples.length > 0 && (
            <ul className="space-y-2">
              {p.examples.map((e, i) => (
                <li key={i} className="flex items-center gap-3">
                  <SpeakButton text={e.source} lang={lang} />
                  <div><p lang={lang} className="font-bold">{e.source}</p>{e.uz && <p className="text-sm text-fg-muted">{e.uz}</p>}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    }
    case "listen":
      return <Listen payload={step.payload as P["listen"]} where={where} lang={lang} />;
    case "speak": {
      const p = step.payload as P["speak"];
      return (
        <div className="space-y-4">
          <p className="text-prompt font-extrabold">{p.prompt}</p>
          <div className="flex items-center gap-3 rounded-sheet bg-primary-soft p-5">
            <SpeakButton text={p.targetText} audioUrl={p.audioUrl} lang={lang} />
            <p lang={lang} className="text-title font-extrabold text-primary-soft-fg">{p.targetText}</p>
          </div>
          <p className="text-sm text-fg-muted">{t("sayAloud")}</p>
          <SpeakCheck key={step.id} {...where} lang={lang} />
        </div>
      );
    }
    case "exercise": {
      const p = step.payload as P["exercise"];
      return <Exercise key={step.id} {...where} item={p.item} itemIndex={0} />;
    }
    case "quiz": {
      const p = step.payload as P["quiz"];
      return <Quiz key={step.id} {...where} items={p.items} passScore={lesson.passScore} />;
    }
  }
}

function Listen({ payload, where, lang }: { payload: P["listen"]; where: Where; lang: string }) {
  const t = useTranslations("reader");
  const [shown, setShown] = useState(false);
  return (
    <div className="space-y-5">
      <AudioPlayer src={payload.audioUrl} />
      {payload.transcript && (
        <div className="space-y-2">
          <button type="button" className="btn btn-secondary" aria-expanded={shown} onClick={() => setShown(!shown)}>{shown ? t("hideText") : t("showText")}</button>
          {shown && <p lang={lang} className="whitespace-pre-line text-lesson">{payload.transcript}</p>}
        </div>
      )}
      {payload.items?.map((item, i) => <Exercise key={`${where.stepId}:${i}`} {...where} item={item} itemIndex={i} number={i + 1} />)}
    </div>
  );
}
