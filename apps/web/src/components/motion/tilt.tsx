"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { isCalm } from "@/lib/motion";

/** Turns the 3D book inside it toward the pointer. */
export function Tilt({ children, className = "", ry = -24, rx = 6 }: { children: ReactNode; className?: string; ry?: number; rx?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const book = ref.current?.querySelector<HTMLElement>(".book");
    if (!book) return;
    const turn = (x: number, y: number) => { book.style.setProperty("--ry", String(ry + x * 44)); book.style.setProperty("--rx", String(rx - y * 22)); };
    turn(0, 0);
    if (isCalm()) return;
    const move = (e: PointerEvent) => turn(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [ry, rx]);
  return <div ref={ref} className={`[perspective:1000px] ${className}`}><div className="hover-book">{children}</div></div>;
}
