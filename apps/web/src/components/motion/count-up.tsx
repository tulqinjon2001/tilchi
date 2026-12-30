"use client";
import { useEffect, useRef } from "react";
import { isCalm } from "@/lib/motion";

/** A number that runs up to its value once. The real value is what is rendered (and read aloud). */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (isCalm() || !value) return;
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / 900));
      el.textContent = String(Math.round(value * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); el.textContent = String(value); };
  }, [value]);
  return <span ref={ref}>{value}</span>;
}
