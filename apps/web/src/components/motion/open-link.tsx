"use client";
import type { MouseEvent, ReactNode } from "react";
import { openBook } from "./effects";

/**
 * A plain link (so it also works offline from the cached page) that first opens the 3D book
 * found inside the nearest [data-book-scene].
 */
export function OpenBookLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const book = e.currentTarget.closest("[data-book-scene]")?.querySelector<HTMLElement>(".book") ?? null;
    void openBook(book, () => window.location.assign(href));
  }
  return <a href={href} className={className} onClick={onClick}>{children}</a>;
}
