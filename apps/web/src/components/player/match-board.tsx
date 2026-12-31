"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { setPair, tapPair } from "@/lib/player/answers";

type Pairs = [number, number][];

/** Tap one side, then the other: a line joins them. Tapping a joined tile takes the pair apart. */
export function MatchBoard({ left, right, pairs, disabled, onChange }: {
  left: string[]; right: string[]; pairs: Pairs; disabled?: boolean; onChange: (p: Pairs) => void;
}) {
  const t = useTranslations("reader");
  const box = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<{ side: "l" | "r"; i: number } | null>(null);
  const [lines, setLines] = useState<{ key: string; d: string }[]>([]);

  useEffect(() => {
    const root = box.current!;
    const draw = () => {
      const o = root.getBoundingClientRect();
      const rect = (id: string) => root.querySelector(`[data-tile="${id}"]`)!.getBoundingClientRect();
      setLines(pairs.map(([l, r]) => {
        const a = rect(`l${l}`), b = rect(`r${r}`), x1 = a.right - o.left, x2 = b.left - o.left, mid = (x1 + x2) / 2;
        const y1 = a.top + a.height / 2 - o.top, y2 = b.top + b.height / 2 - o.top;
        return { key: `${l}-${r}`, d: `M${x1} ${y1}C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}` };
      }));
    };
    const resize = new ResizeObserver(draw);
    resize.observe(root);
    return () => resize.disconnect();
  }, [pairs]);

  function tap(side: "l" | "r", i: number) {
    const mine = pairs.find((p) => p[side === "l" ? 0 : 1] === i);
    if (!picked && mine) return onChange(setPair(pairs, mine[0], null));
    if (!picked || picked.side === side) return setPicked(picked?.side === side && picked.i === i ? null : { side, i });
    onChange(tapPair(pairs, side === "l" ? i : picked.i, side === "l" ? picked.i : i, { left: left.length, right: right.length }));
    setPicked(null);
  }

  const tile = (side: "l" | "r", text: string, i: number) => {
    const joined = pairs.find((p) => p[side === "l" ? 0 : 1] === i);
    const on = picked?.side === side && picked.i === i;
    return (
      <button key={i} type="button" data-tile={`${side}${i}`} aria-pressed={on || !!joined} onClick={() => tap(side, i)}
        aria-label={joined ? t("pairedWith", { left: left[joined[0]]!, right: right[joined[1]]! }) : undefined}
        className={`min-h-14 w-full rounded-button border-2 px-3 py-2 font-semibold break-words transition-[transform,background-color,border-color] duration-300 ease-spring disabled:cursor-default ${
          on ? "scale-[1.04] border-accent bg-accent-soft" : joined ? "border-primary bg-primary-soft text-primary-soft-fg" : "border-line bg-surface enabled:hover:border-primary"}`}>
        {text}
      </button>
    );
  };

  return (
    <div>
      {!disabled && <p className="mb-3 text-sm text-fg-muted">{t("matchHint")}</p>}
      <div ref={box} className="relative grid grid-cols-2 gap-x-10 sm:gap-x-20">
        <div className="space-y-2.5">{left.map((x, i) => tile("l", x, i))}</div>
        <div className="space-y-2.5">{right.map((x, i) => tile("r", x, i))}</div>
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible">
          {lines.map((l) => <path key={l.key} d={l.d} pathLength={1} strokeDasharray={1} fill="none" stroke="var(--primary)" strokeWidth={4} strokeLinecap="round" className="animate-[draw-line_0.4s_var(--ease-glide)]" />)}
        </svg>
      </div>
    </div>
  );
}
