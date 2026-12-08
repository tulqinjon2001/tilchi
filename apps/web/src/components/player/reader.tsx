"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChatPanel } from "@/components/ai/chat-panel";
import { Practice } from "@/components/ai/practice";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { EditionContent, OfflineLesson } from "@/lib/content-types";
import { warmOfflinePages } from "@/lib/offline/caches";
import { getDb, type LessonProgressRow, type TilchiDb } from "@/lib/offline/db";
import { recordStep } from "@/lib/offline/mutations";
import { syncOnce } from "@/lib/offline/sync";
import { lessonState, orderedLessons, pickLesson, type LessonState } from "@/lib/player/lessons";
import { useLive } from "@/lib/use-live";
import { useStudyTime } from "@/lib/use-study-time";
import { StepView } from "./step-view";

type Load = { content: EditionContent } | { error: "offline" | "missing" } | null;
type Address = { editionId: string | null; lessonId: string | null };

/** Where we are, taken from the address bar (this page may be served from cache for any query). */
function readAddress(): Address {
  const q = new URLSearchParams(window.location.search);
  return { editionId: q.get("nashr"), lessonId: q.get("dars") };
}

const lessonUrl = (editionId: string, lessonId: string) =>
  `?nashr=${encodeURIComponent(editionId)}&dars=${encodeURIComponent(lessonId)}`;

/**
 * O'quv xonasi. Everything is read from the device: lesson content from a download (or fetched
 * once), progress from the synced mirror. So it works the same with and without a network.
 */
export function Reader({ lang, profileId }: { lang: string; profileId: string }) {
  const t = useTranslations("reader");
  const db = useMemo(() => getDb(profileId), [profileId]);
  const [address, setAddress] = useState<Address | null>(null);
  const [load, setLoad] = useState<Load>(null);
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    const update = () => setAddress(readAddress());
    update();
    window.addEventListener("popstate", update);
    void syncOnce(db, profileId).catch(() => {}).finally(() => setSynced(true));
    void warmOfflinePages(lang);
    return () => window.removeEventListener("popstate", update);
  }, [db, profileId, lang]);

  // The edition to read: named in the address, else the most recently started one.
  const latest = useLive(async () => {
    const rows = await db.enrollments.toArray();
    return rows.sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]?.editionId ?? null;
  }, [db]);
  const editionId = address ? (address.editionId ?? latest) : undefined;

  useEffect(() => {
    if (editionId === undefined) return;
    if (editionId === null) {
      if (synced) setLoad({ error: "missing" });
      return;
    }
    let stale = false;
    void (async (): Promise<Load> => {
      const saved = await db.editions.get(editionId);
      if (saved) return { content: saved.content };
      const res = await fetch(`/api/content/editions/${encodeURIComponent(editionId)}?profileId=${encodeURIComponent(profileId)}`).catch(() => null);
      if (!res) return { error: "offline" };
      return res.ok ? { content: (await res.json()) as EditionContent } : { error: "missing" };
    })().then((r) => { if (!stale) setLoad(r); });
    return () => { stale = true; };
  }, [db, profileId, editionId]);

  const progress = useLive(async () => {
    if (!editionId) return null;
    const enrollment = (await db.enrollments.toArray()).find((e) => e.editionId === editionId);
    if (!enrollment) return null;
    const rows = await db.lessonProgress.where("enrollmentId").equals(enrollment.id).toArray();
    return { enrollment, byLesson: new Map<string, LessonProgressRow>(rows.map((r) => [r.lessonId, r])) };
  }, [db, editionId]);

  const learnerId = useLive(async () => (await db.learners.toArray()).find((l) => l.languageCode === lang)?.id ?? null, [db, lang]);
  useStudyTime(db, learnerId);

  const open = useCallback((lessonId: string) => {
    window.history.pushState(null, "", lessonUrl(editionId!, lessonId));
    setAddress({ editionId: editionId!, lessonId });
    window.scrollTo({ top: 0 });
  }, [editionId]);

  // Wait for progress before choosing, or a returning learner would see lesson 1 flash by.
  const content = load && "content" in load && load.content.editionId === editionId ? load.content : null;
  const lessons = useMemo(() => (content ? orderedLessons(content) : []), [content]);
  const lesson = progress && (progress.byLesson.size || synced) ? pickLesson(lessons, progress.byLesson, address?.lessonId) : undefined;

  // Pin the chosen lesson: finishing it must show the result, not jump on to the next one.
  const chosenId = lesson?.id;
  useEffect(() => {
    if (!chosenId || !editionId || address?.lessonId === chosenId) return;
    window.history.replaceState(null, "", lessonUrl(editionId, chosenId));
    setAddress({ editionId, lessonId: chosenId });
  }, [chosenId, editionId, address?.lessonId]);

  // Below the wide layout the lesson and the assistant share the space as two tabs.
  const [tab, setTab] = useState<"lesson" | "assistant">("lesson");
  const [stepType, setStepType] = useState<string | null>(null);
  const [helper, setHelper] = useState<"chat" | "practice">("chat");

  const loading = <p role="status" className="text-fg-muted">{t("loading")}</p>;
  if (load && "error" in load) return <Notice text={t(load.error === "offline" ? "needDownload" : "noBook")} lang={lang} />;
  if (progress === null) return synced ? <Notice text={t("notStarted")} lang={lang} /> : loading;
  if (!content || !progress) return loading;
  if (!lesson) return synced ? <Notice text={t("noBook")} lang={lang} /> : loading;
  const saved = progress.byLesson.get(lesson.id);
  const next = lessons[lessons.indexOf(lesson) + 1];

  const unlocked = saved && lessonState(saved) !== "locked" ? saved : null;
  const showAssistant = !!unlocked && tab === "assistant";

  return (
    // data-wide: the shell gives this page more room for the three columns.
    <div data-wide className="space-y-5 xl:grid xl:grid-cols-[13rem_minmax(0,1fr)_19rem] xl:items-start xl:gap-4 xl:space-y-0">
      <Contents content={content} lessons={lessons} progress={progress.byLesson} currentId={lesson.id} onOpen={open} />
      <article className="min-w-0 space-y-5">
        <header>
          <p className="text-sm font-semibold text-fg-muted">{content.bookTitle}</p>
          <h1 className="text-title font-black">{lesson.title}</h1>
        </header>
        {unlocked && (
          <div role="tablist" aria-label={t("view")} className="flex gap-2 xl:hidden">
            {(["lesson", "assistant"] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={`min-h-11 flex-1 rounded-full border-2 px-4 text-sm font-extrabold ${tab === k ? "border-primary bg-primary-soft text-primary-soft-fg" : "border-line bg-surface"}`}>
                {t(k === "lesson" ? "tabLesson" : "tabAssistant")}
              </button>
            ))}
          </div>
        )}
        {/* Both stay mounted, so switching tabs loses neither answers nor the conversation. */}
        <div className={showAssistant ? "hidden xl:block" : undefined}>
          {!unlocked
            ? <p className="card p-5 font-semibold text-fg-muted">🔒 {t("locked")}</p>
            : <Steps key={lesson.id} db={db} profileId={profileId} content={content} lesson={lesson} saved={unlocked} onStep={setStepType}
                next={next && lessonState(progress.byLesson.get(next.id)) !== "locked" ? () => open(next.id) : undefined} />}
        </div>
      </article>
      {unlocked && (
        <aside aria-label={t("tabAssistant")}
          className={`card flex-col gap-3 p-4 xl:sticky xl:top-10 xl:flex xl:h-[calc(100dvh-5rem)] ${showAssistant ? "flex" : "hidden"}`}>
          <h2 className="hidden font-extrabold xl:block">{t("tabAssistant")}</h2>
          {stepType === "quiz"
            ? <p className="text-sm font-semibold text-fg-muted">{t("quizNoHelp")}</p>
            : (
              <>
                <div className="flex gap-2">
                  {(["chat", "practice"] as const).map((k) => (
                    <button key={k} type="button" aria-pressed={helper === k} onClick={() => setHelper(k)}
                      className={`min-h-11 flex-1 rounded-control text-sm font-bold ${helper === k ? "bg-primary-soft text-primary-soft-fg" : "bg-surface-sunken text-fg-muted"}`}>
                      {t(k === "chat" ? "helperChat" : "helperPractice")}
                    </button>
                  ))}
                </div>
                {/* Both stay mounted: switching keeps the conversation and the exercises. */}
                <div key={lesson.id} className="contents">
                  <div className={helper === "chat" ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
                    <ChatPanel profileId={profileId} enrollmentId={unlocked.enrollmentId} lessonId={lesson.id} />
                  </div>
                  <div className={helper === "practice" ? "flex max-h-[70dvh] min-h-0 flex-1 flex-col xl:max-h-none" : "hidden"}>
                    <Practice profileId={profileId} enrollmentId={unlocked.enrollmentId} lessonId={lesson.id} />
                  </div>
                </div>
              </>
            )}
        </aside>
      )}
    </div>
  );
}

function Steps({ db, profileId, content, lesson, saved, next, onStep }: {
  db: TilchiDb; profileId: string; content: EditionContent; lesson: OfflineLesson; saved: LessonProgressRow; next?: () => void;
  onStep: (type: string) => void;
}) {
  const t = useTranslations("reader");
  const last = lesson.steps.length - 1;
  // Continue where this learner stopped; a finished lesson starts over from the top.
  const [index, setIndex] = useState(() => (saved.completedAt ? 0 : Math.max(0, Math.min(saved.stepIndex, last))));
  const top = useRef<HTMLDivElement>(null);
  const { enrollmentId } = saved;

  useEffect(() => { void recordStep(db, enrollmentId, lesson.id, index); }, [db, enrollmentId, lesson.id, index]);

  const step = lesson.steps[index];
  const type = step?.type;
  useEffect(() => { if (type) onStep(type); }, [type, onStep]);
  if (!step) return <p className="card p-5 text-fg-muted">{t("emptyLesson")}</p>;
  const go = (i: number) => { setIndex(i); top.current?.scrollIntoView({ block: "nearest" }); };

  return (
    <div ref={top} className="space-y-4">
      <nav aria-label={t("steps")} className="flex gap-1.5">
        {lesson.steps.map((s, i) => (
          <button key={s.id} type="button" onClick={() => go(i)} aria-current={i === index ? "step" : undefined}
            aria-label={`${i + 1}. ${t(`step_${s.type}`)}`} className="flex-1 py-2">
            <span className={`block h-2 rounded-full ${i === index ? "bg-primary" : i < index || saved.completedAt ? "bg-brand-300" : "bg-line"}`} />
          </button>
        ))}
      </nav>
      <section className="card space-y-4 p-5">
        <h2 className="text-sm font-extrabold tracking-wide text-fg-muted uppercase">{t(`step_${step.type}`)} · {index + 1}/{lesson.steps.length}</h2>
        <StepView key={step.id} content={content} lesson={lesson} step={step} where={{ db, profileId, enrollmentId, lessonId: lesson.id, stepId: step.id }} />
      </section>
      {saved.completedAt && <p className="font-bold text-success">✓ {t("lessonDone")}</p>}
      <div className="flex justify-between gap-3">
        <button type="button" className="btn btn-secondary" disabled={index === 0} onClick={() => go(index - 1)}>{t("prev")}</button>
        {index < last
          ? <button type="button" className="btn btn-primary" onClick={() => go(index + 1)}>{t("next")}</button>
          : saved.completedAt && next && <button type="button" className="btn btn-primary" onClick={next}>{t("nextLesson")}</button>}
      </div>
    </div>
  );
}

const MARK: Record<LessonState, string> = { done: "✓", open: "•", locked: "🔒" };

function Contents({ content, lessons, progress, currentId, onOpen }: {
  content: EditionContent; lessons: OfflineLesson[]; progress: Map<string, LessonProgressRow>; currentId: string; onOpen: (id: string) => void;
}) {
  const t = useTranslations("reader");
  const [expanded, setExpanded] = useState(false);
  const done = lessons.filter((l) => progress.get(l.id)?.completedAt).length;
  const list = useRef<HTMLDivElement>(null);
  // A long book scrolls inside its own column; keep the open lesson in sight there, without moving the page.
  useEffect(() => {
    const box = list.current, item = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!box || !item) return;
    const top = item.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + item.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top - box.clientHeight / 3;
  }, [currentId, expanded]);
  return (
    <aside className="card p-3 xl:sticky xl:top-10 xl:flex xl:max-h-[calc(100dvh-5rem)] xl:flex-col">
      <button type="button" className="flex min-h-11 w-full shrink-0 items-center justify-between gap-3 px-2 font-extrabold xl:pointer-events-none"
        aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <span>{t("contents")}</span>
        <span className="text-sm font-semibold text-fg-muted">{done}/{lessons.length} <span aria-hidden="true" className="xl:hidden">{expanded ? "▲" : "▼"}</span></span>
      </button>
      <div ref={list} className={`${expanded ? "block" : "hidden"} relative max-h-[60dvh] space-y-3 overflow-y-auto overscroll-contain pt-2 xl:block xl:max-h-none xl:min-h-0`}>
        {[...content.chapters].sort((a, b) => a.order - b.order).map((c) => (
          <div key={c.id}>
            <p className="px-2 text-xs font-extrabold text-fg-subtle uppercase">{c.title}</p>
            <ul>
              {lessons.filter((l) => l.chapterId === c.id).map((l) => {
                const s = lessonState(progress.get(l.id));
                return (
                  <li key={l.id}>
                    <button type="button" disabled={s === "locked"} aria-current={l.id === currentId ? "page" : undefined}
                      onClick={() => { setExpanded(false); onOpen(l.id); }}
                      className={`flex min-h-11 w-full items-center gap-2 rounded-control px-2 text-left text-sm disabled:text-fg-subtle ${l.id === currentId ? "bg-primary-soft font-extrabold text-primary-soft-fg" : "font-semibold enabled:hover:bg-surface-sunken"}`}>
                      <span aria-hidden="true" className="w-5 shrink-0 text-center">{MARK[s]}</span>
                      <span className="sr-only">{t(`state_${s}`)}: </span>
                      {l.title}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </aside>
  );
}

function Notice({ text, lang }: { text: string; lang: string }) {
  const t = useTranslations("reader");
  return (
    <div className="card space-y-4 p-5">
      <p className="font-semibold">{text}</p>
      <Link href={`/${lang}/kitoblar`} className="btn btn-primary">{t("toBooks")}</Link>
    </div>
  );
}
