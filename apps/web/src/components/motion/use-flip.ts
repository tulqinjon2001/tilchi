"use client";
import { useLayoutEffect, useRef } from "react";
import { isCalm } from "@/lib/motion";

/** Children marked data-flip="key" glide from where they were to where a render put them. */
export function useFlip<T extends HTMLElement>() {
  const box = useRef<T>(null);
  const last = useRef(new Map<string, { x: number; y: number }>());
  useLayoutEffect(() => {
    const root = box.current;
    if (!root) return;
    const origin = root.getBoundingClientRect(), now = new Map<string, { x: number; y: number }>();
    for (const el of root.querySelectorAll<HTMLElement>("[data-flip]")) {
      el.getAnimations().forEach((a) => a.id === "flip" && a.cancel());
      const r = el.getBoundingClientRect(), at = { x: r.left - origin.left, y: r.top - origin.top }, was = last.current.get(el.dataset.flip!);
      now.set(el.dataset.flip!, at);
      if (was && !isCalm() && (was.x !== at.x || was.y !== at.y)) {
        el.animate([{ transform: `translate(${was.x - at.x}px, ${was.y - at.y}px)` }, { transform: "none" }], { id: "flip", duration: 420, easing: "cubic-bezier(.34,1.35,.64,1)" });
      }
    }
    last.current = now;
  });
  return box;
}
