"use client";
import { useTranslations } from "next-intl";
import type { ItemAnswer, ItemPublic } from "@tilchi/content-schema";
import { freeTokens, setPair, toggleChoice } from "@/lib/player/answers";
import { AudioPlayer } from "./audio";

type Props = {
  item: ItemPublic;
  value: ItemAnswer;
  onChange: (a: ItemAnswer) => void;
  disabled?: boolean;
  /** true/false once the server has graded it. */
  verdict?: boolean;
  number?: number;
};

const option = (on: boolean) =>
  `min-h-12 w-full rounded-button border-2 px-4 py-2 text-left font-semibold transition-colors disabled:cursor-default ${
    on ? "border-primary bg-primary-soft text-primary-soft-fg" : "border-line bg-surface enabled:hover:bg-surface-sunken"
  }`;
const chip = "min-h-11 rounded-control border-2 border-line bg-surface px-3 font-semibold disabled:cursor-default";

/** One question. Answer keys are not on the device, so nothing here can know the right answer. */
export function Item({ item, value, onChange, disabled, verdict, number }: Props) {
  const t = useTranslations("reader");
  const prompt = "prompt" in item && item.prompt ? item.prompt : t(`prompt_${item.kind}`);

  return (
    <fieldset disabled={disabled} className="space-y-3">
      <legend className="mb-2 text-prompt font-extrabold">
        {number !== undefined && `${number}. `}{prompt}
        {verdict !== undefined && (
          <span className={`ml-2 text-base ${verdict ? "text-success" : "text-danger"}`}>{verdict ? `✓ ${t("right")}` : `✗ ${t("wrong")}`}</span>
        )}
      </legend>

      {item.kind === "choice" && value.kind === "choice" && (
        <>
          {item.multi && <p className="text-sm text-fg-muted">{t("multi")}</p>}
          <div className="space-y-2">
            {item.options.map((o, i) => {
              const on = value.selected.includes(i);
              return (
                <button key={i} type="button" aria-pressed={on} className={option(on)}
                  onClick={() => onChange({ kind: "choice", selected: toggleChoice(value.selected, i, item.multi) })}>
                  {o}
                </button>
              );
            })}
          </div>
        </>
      )}

      {item.kind === "dictation" && <AudioPlayer src={item.audioUrl} />}

      {(value.kind === "fill" || value.kind === "translate" || value.kind === "dictation") && (
        <input className="field" value={value.text} maxLength={1000} placeholder={t("typeHere")} aria-label={prompt}
          autoCapitalize="off" autoComplete="off" spellCheck={false}
          onChange={(e) => onChange({ kind: value.kind, text: e.target.value })} />
      )}

      {item.kind === "order" && value.kind === "order" && (
        <div className="space-y-3">
          <div className="flex min-h-14 flex-wrap items-center gap-2 rounded-control border-2 border-dashed border-line-strong p-2" aria-label={t("yourSentence")}>
            {value.sequence.map((w, i) => (
              <button key={i} type="button" className={chip} onClick={() => onChange({ kind: "order", sequence: value.sequence.filter((_, j) => j !== i) })}>{w}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {freeTokens(item.tokens, value.sequence).map((i) => (
              <button key={i} type="button" className={chip} onClick={() => onChange({ kind: "order", sequence: [...value.sequence, item.tokens[i]!] })}>{item.tokens[i]}</button>
            ))}
          </div>
        </div>
      )}

      {item.kind === "match" && value.kind === "match" && (
        <div className="space-y-2">
          {item.left.map((l, i) => (
            <label key={i} className="grid grid-cols-2 items-center gap-3">
              <span className="font-semibold">{l}</span>
              <select className="field" value={value.pairs.find(([x]) => x === i)?.[1] ?? ""}
                onChange={(e) => onChange({ kind: "match", pairs: setPair(value.pairs, i, e.target.value === "" ? null : Number(e.target.value)) })}>
                <option value="">{t("choose")}</option>
                {item.right.map((r, j) => <option key={j} value={j}>{r}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
