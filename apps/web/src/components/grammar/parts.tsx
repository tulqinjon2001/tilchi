"use client";
import Link from "next/link";
import { useEffect } from "react";
import { icons } from "@/components/icons";
import { warmOfflinePages } from "@/lib/offline/caches";

/** Title, way back to the grammar page and the button that starts the drill. */
export function Head({ title, hint, back, action, href }: { title: string; hint: string; back: string; action: string; href: string }) {
  useEffect(() => { void warmOfflinePages("ru"); }, []);
  return (
    <>
      <header>
        <Link href="/ru/grammatika" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary"><icons.arrowLeft width={18} height={18} />{back}</Link>
        <h1 className="text-title font-black">{title}</h1>
      </header>
      <section className="rise flex flex-wrap items-center justify-between gap-4 rounded-sheet bg-hero p-6 text-white">
        <p className="min-w-0 flex-1 basis-60 font-semibold text-brand-50">{hint}</p>
        <Link href={href} className="btn btn-accent w-full sm:w-auto">{action}<icons.arrowRight width={18} height={18} /></Link>
      </section>
    </>
  );
}

export function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-11 rounded-full border-2 px-4 text-sm font-bold ${on ? "border-primary bg-primary-soft text-primary-soft-fg" : "border-line bg-surface"}`}>
      {children}
    </button>
  );
}
