"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { moveChapter, moveLesson, nudgeChapter, nudgeLesson, type Layout } from "@/lib/layout";
import { saveLayoutAction } from "@/server/admin/actions";

type Chapter = { id: string; title: string };
type Lesson = { id: string; title: string; slug: string; steps: number };

/**
 * Drag-and-drop ordering of chapters and lessons. Every action is also available without a mouse
 * (↑ ↓ buttons and a "move to chapter" select). Changes are applied optimistically via the pure
 * helpers in lib/layout and saved right away; on a server error the previous layout is restored.
 */
export function StructureEditor({ editionId, chapters, lessons, initial, locked }: {
  editionId: string; chapters: Chapter[]; lessons: Lesson[]; initial: Layout; locked: boolean;
}) {
  const [layout, setLayout] = useState<Layout>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [drag, setDrag] = useState<{ kind: "lesson" | "chapter"; id: string } | null>(null);
  const ch = new Map(chapters.map((c) => [c.id, c]));
  const ls = new Map(lessons.map((l) => [l.id, l]));

  function apply(next: Layout) {
    if (next === layout) return;
    const prev = layout;
    setLayout(next);
    setError(null);
    start(async () => {
      const r = await saveLayoutAction(editionId, next);
      if (r.error) { setLayout(prev); setError(r.error); }
    });
  }

  const dropOnLesson = (chapterId: string, index: number) => {
    if (drag?.kind === "lesson") apply(moveLesson(layout, drag.id, chapterId, index));
    setDrag(null);
  };

  return (
    <div className="space-y-4" aria-busy={pending}>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {layout.map((c, ci) => (
        <section
          key={c.chapterId}
          draggable={!locked}
          onDragStart={(e) => { if (e.target === e.currentTarget) setDrag({ kind: "chapter", id: c.chapterId }); }}
          onDragEnd={() => setDrag(null)}
          onDragOver={(e) => { if (drag) e.preventDefault(); }}
          onDrop={(e) => {
            e.preventDefault();
            if (drag?.kind === "chapter") apply(moveChapter(layout, drag.id, ci));
            else if (drag?.kind === "lesson") apply(moveLesson(layout, drag.id, c.chapterId, c.lessonIds.length));
            setDrag(null);
          }}
          className="rounded-lg border bg-white p-3"
          data-chapter={c.chapterId}
        >
          <header className="flex items-center gap-2">
            <span className="cursor-grab select-none text-neutral-400" aria-hidden>⠿</span>
            <h2 className="flex-1 font-medium">{ci + 1}. {ch.get(c.chapterId)?.title}</h2>
            {!locked && (
              <>
                <button type="button" aria-label="Bobni yuqoriga" disabled={ci === 0} onClick={() => apply(nudgeChapter(layout, c.chapterId, -1))} className="rounded border px-2 text-sm disabled:opacity-30">↑</button>
                <button type="button" aria-label="Bobni pastga" disabled={ci === layout.length - 1} onClick={() => apply(nudgeChapter(layout, c.chapterId, 1))} className="rounded border px-2 text-sm disabled:opacity-30">↓</button>
              </>
            )}
          </header>
          <ol className="mt-2 space-y-1">
            {c.lessonIds.map((id, li) => {
              const l = ls.get(id);
              if (!l) return null;
              return (
                <li
                  key={id}
                  draggable={!locked}
                  onDragStart={(e) => { e.stopPropagation(); setDrag({ kind: "lesson", id }); }}
                  onDragEnd={() => setDrag(null)}
                  onDragOver={(e) => { if (drag?.kind === "lesson") e.preventDefault(); }}
                  onDrop={(e) => { e.preventDefault(); e.stopPropagation(); dropOnLesson(c.chapterId, li); }}
                  className={`flex flex-wrap items-center gap-2 rounded border px-2 py-1.5 text-sm ${drag?.id === id ? "opacity-40" : ""}`}
                  data-lesson={id}
                >
                  <span className="cursor-grab select-none text-neutral-400" aria-hidden>⠿</span>
                  <Link href={`/admin/darslar/${id}`} className="flex-1 underline-offset-2 hover:underline">{l.title}</Link>
                  <span className="text-xs text-neutral-500">{l.slug} · {l.steps} bosqich</span>
                  {!locked && (
                    <>
                      <button type="button" aria-label="Yuqoriga" disabled={li === 0} onClick={() => apply(nudgeLesson(layout, id, -1))} className="rounded border px-2 disabled:opacity-30">↑</button>
                      <button type="button" aria-label="Pastga" disabled={li === c.lessonIds.length - 1} onClick={() => apply(nudgeLesson(layout, id, 1))} className="rounded border px-2 disabled:opacity-30">↓</button>
                      {layout.length > 1 && (
                        <select aria-label="Boshqa bobga ko‘chirish" value="" onChange={(e) => e.target.value && apply(moveLesson(layout, id, e.target.value, Number.MAX_SAFE_INTEGER))} className="rounded border px-1 py-0.5 text-xs">
                          <option value="">Bobga ko‘chirish…</option>
                          {layout.filter((o) => o.chapterId !== c.chapterId).map((o) => <option key={o.chapterId} value={o.chapterId}>{ch.get(o.chapterId)?.title}</option>)}
                        </select>
                      )}
                    </>
                  )}
                </li>
              );
            })}
            {c.lessonIds.length === 0 && <li className="rounded border border-dashed px-2 py-2 text-xs text-neutral-500">Dars yo‘q. Boshqa bobdan sudrab keling yoki yangi dars qo‘shing.</li>}
          </ol>
        </section>
      ))}
    </div>
  );
}
