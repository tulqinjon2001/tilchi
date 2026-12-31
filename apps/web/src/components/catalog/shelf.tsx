"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { icons } from "@/components/icons";
import { Book3D } from "@/components/motion/book-3d";
import { openBook } from "@/components/motion/effects";
import { isCalm } from "@/lib/motion";
import type { PublicBookCard } from "@/server/catalog/public";

/** Fewer books than this stand in an arc that ends; from here on they close into a ring. */
const RING = 6;

/** The books on a turntable: drag it, use the arrows, press the front book to open it. */
export function Shelf({ lang, books }: { lang: string; books: PublicBookCard[] }) {
  const t = useTranslations("catalog");
  const router = useRouter();
  const n = books.length, ring = n >= RING, step = (Math.PI * 2) / Math.max(n, RING);
  const stage = useRef<HTMLDivElement>(null);
  // `at` is where the turntable is, `to` where the spring pulls it, both counted in books.
  const move = useRef({ at: 0, to: 0, speed: 0, frame: 0, drag: null as null | { x: number; from: number; moved: boolean } });
  const [front, setFront] = useState(0);
  const book = books[front]!;

  const wrap = (i: number) => ((i % n) + n) % n;
  const clamp = (v: number) => (ring ? v : Math.max(0, Math.min(n - 1, v)));

  function place() {
    const el = stage.current;
    if (!el) return;
    const radius = Math.min(el.clientWidth * 0.42, 340);
    [...el.querySelectorAll<HTMLElement>("[data-place]")].forEach((node, i) => {
      const a = (i - move.current.at) * step, depth = Math.cos(a);
      node.style.transform = `translate(-50%, -50%) translate3d(${Math.sin(a) * radius}px, 0, ${(depth - 1) * radius}px)`;
      node.style.zIndex = String(Math.round(depth * 100) + 100);
      node.style.filter = `brightness(${0.72 + 0.28 * Math.max(0, depth)})`;
      node.querySelector<HTMLElement>(".book")!.style.setProperty("--ry", String(-22 - Math.sin(a) * 38));
    });
  }
  function run() {
    const m = move.current;
    cancelAnimationFrame(m.frame);
    if (isCalm()) { m.at = m.to; m.speed = 0; return place(); }
    const tick = () => {
      m.speed = (m.speed + (m.to - m.at) * 0.055) * 0.8;
      m.at += m.speed;
      place();
      if (Math.abs(m.speed) > 0.0005 || Math.abs(m.to - m.at) > 0.0005) m.frame = requestAnimationFrame(tick);
    };
    m.frame = requestAnimationFrame(tick);
  }
  function go(to: number) {
    move.current.to = clamp(to);
    setFront(wrap(Math.round(move.current.to)));
    run();
  }
  /** The same book again, whichever way round is shorter. */
  const near = (i: number) => { const at = Math.round(move.current.to); return ring ? at + ((((i - at) % n) + n + Math.floor(n / 2)) % n) - Math.floor(n / 2) : i; };

  useEffect(() => {
    const m = move.current;
    place();
    const resize = new ResizeObserver(place);
    resize.observe(stage.current!);
    return () => { resize.disconnect(); cancelAnimationFrame(m.frame); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- place() reads only refs and the list this shelf was made for
  }, []);

  const href = `/${lang}/kitoblar/${book.slug}`;

  function down(e: PointerEvent) {
    if (e.button) return;
    move.current.drag = { x: e.clientX, from: move.current.at, moved: false };
  }
  function drag(e: PointerEvent) {
    const d = move.current.drag;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 6) return;
    if (!d.moved) { d.moved = true; stage.current!.setPointerCapture(e.pointerId); }
    move.current.to = clamp(d.from - dx / 150);
    run();
  }
  function up(e: PointerEvent) {
    const d = move.current.drag;
    move.current.drag = null;
    if (!d) return;
    if (d.moved) return go(Math.round(move.current.to));
    const hit = (e.target as HTMLElement).closest<HTMLElement>("[data-place]");
    if (!hit) return;
    const i = Number(hit.dataset.place);
    if (i === front) void openBook(hit.querySelector<HTMLElement>(".book"), () => router.push(href));
    else go(near(i));
  }
  function key(e: KeyboardEvent) {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); go(Math.round(move.current.to) + (e.key === "ArrowRight" ? 1 : -1)); }
  }

  const at = Math.round(move.current.to);
  const arrow = "grid size-12 shrink-0 place-items-center rounded-full border border-line bg-surface text-primary transition-transform duration-300 ease-spring enabled:hover:scale-110 disabled:opacity-35";
  return (
    <section aria-label={t("shelf")} onKeyDown={key}>
      <div ref={stage} aria-hidden="true" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={() => { if (move.current.drag?.moved) go(Math.round(move.current.to)); move.current.drag = null; }}
        className="relative h-72 cursor-grab touch-pan-y select-none [perspective:1100px] active:cursor-grabbing sm:h-80 [--w:9.5rem] sm:[--w:11rem]">
        {books.map((b, i) => (
          <div key={b.slug} data-place={i} className="absolute top-1/2 left-1/2 [transform-style:preserve-3d]"><Book3D book={{ title: b.title, coverUrl: b.coverUrl, lang }} /></div>
        ))}
      </div>
      <div className="mx-auto flex max-w-lg items-center gap-3">
        {n > 1 && <button type="button" className={arrow} aria-label={t("prevBook")} disabled={!ring && at <= 0} onClick={() => go(at - 1)}><icons.arrowLeft /></button>}
        <div key={book.slug} aria-live="polite" className="rise min-w-0 flex-1 text-center">
          <h2 className="text-title font-black text-balance">{book.title}</h2>
          {book.subtitle && <p className="text-fg-muted">{book.subtitle}</p>}
          <p className="mt-1 text-sm font-semibold text-fg-muted">{book.levelFrom}–{book.levelTo} · {t("lessons", { n: book.lessonCount })}</p>
        </div>
        {n > 1 && <button type="button" className={arrow} aria-label={t("nextBook")} disabled={!ring && at >= n - 1} onClick={() => go(at + 1)}><icons.arrowRight /></button>}
      </div>
      <div className="mt-5 flex justify-center">
        <a href={href} className="btn btn-primary w-full sm:w-auto" onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          void openBook(stage.current?.querySelector<HTMLElement>(`[data-place="${front}"] .book`) ?? null, () => router.push(href));
        }}>{t("open")}</a>
      </div>
    </section>
  );
}
