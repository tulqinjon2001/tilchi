"use client";
import { useTranslations } from "next-intl";
import type { ItemAnswer, ItemPublic } from "@tilchi/content-schema";
import { useFlip } from "@/components/motion/use-flip";
import { freeTokens, toggleChoice, tokenKeys } from "@/lib/player/answers";
import { AudioPlayer } from "./audio";
import { MatchBoard } from "./match-board";

type Props = {
  item: ItemPublic;
  value: ItemAnswer;
  onChange: (a: ItemAnswer) => void;
  disabled?: boolean;
  /** true/false once the server has graded it. */
  verdict?: boolean;
  number?: number;
};

const PICKED = { none: "border-primary bg-primary-soft text-primary-soft-fg", right: "border-success bg-success-soft text-success-soft-fg", wrong: "border-danger bg-danger-soft text-danger-soft-fg" };
const option = (on: boolean, verdict?: boolean) =>
  `min-h-14 w-full rounded-button border-2 px-4 py-2 text-left font-semibold transition-[transform,background-color,border-color] duration-300 ease-spring enabled:active:scale-[0.98] disabled:cursor-default ${
    on ? PICKED[verdict === undefined ? "none" : verdict ? "right" : "wrong"] : "border-line bg-surface enabled:hover:border-primary"
  }`;
const chip = "min-h-12 rounded-button border-2 px-4 font-semibold transition-colors enabled:hover:border-primary disabled:cursor-default";

/** One question. Answer keys are not on the device, so nothing here can know the right answer. */
export function Item({ item, value, onChange, disabled, verdict, number }: Props) {
  const t = useTranslations("reader");
  const prompt = "prompt" in item && item.prompt ? item.prompt : t(`prompt_${item.kind}`);

  return (
    <fieldset disabled={disabled} className="space-y-3">
      <legend className="mb-2 text-prompt font-extrabold">
        {number !== undefined && `${number}. `}{prompt}
        {verdict !== undefined && (
          <span className={`ml-2 inline-block text-base ${verdict ? "pop text-success" : "shake text-danger"}`}>{verdict ? `✓ ${t("right")}` : `✗ ${t("wrong")}`}</span>
        )}
      </legend>

      {item.kind === "choice" && value.kind === "choice" && (
        <>
          {item.multi && <p className="text-sm text-fg-muted">{t("multi")}</p>}
          <div className="space-y-2">
            {item.options.map((o, i) => {
              const on = value.selected.includes(i);
              return (
                <button key={i} type="button" aria-pressed={on} className={option(on, verdict)}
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
        <Order tokens={item.tokens} sequence={value.sequence} label={t("yourSentence")} onChange={(sequence) => onChange({ kind: "order", sequence })} />
      )}

      {item.kind === "match" && value.kind === "match" && (
        <MatchBoard left={item.left} right={item.right} pairs={value.pairs} disabled={disabled} onChange={(pairs) => onChange({ kind: "match", pairs })} />
      )}
    </fieldset>
  );
}

/** Words fly between the bank and the sentence. */
function Order({ tokens, sequence, label, onChange }: { tokens: string[]; sequence: string[]; label: string; onChange: (s: string[]) => void }) {
  const box = useFlip<HTMLDivElement>();
  const free = freeTokens(tokens, sequence);
  const keys = tokenKeys([...sequence, ...free.map((i) => tokens[i]!)]);
  return (
    <div ref={box} className="space-y-4">
      <div role="group" aria-label={label} className="flex min-h-[4.5rem] flex-wrap items-center gap-2 border-b-2 border-line-strong pb-3">
        {sequence.map((w, i) => (
          <button key={keys[i]} data-flip={keys[i]} type="button" className={`${chip} border-primary bg-primary-soft text-primary-soft-fg`} onClick={() => onChange(sequence.filter((_, j) => j !== i))}>{w}</button>
        ))}
      </div>
      <div className="flex min-h-12 flex-wrap gap-2">
        {free.map((i, n) => (
          <button key={keys[sequence.length + n]} data-flip={keys[sequence.length + n]} type="button" className={`${chip} border-line bg-surface`} onClick={() => onChange([...sequence, tokens[i]!])}>{tokens[i]}</button>
        ))}
      </div>
    </div>
  );
}
