"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChatPanel } from "@/components/ai/chat-panel";
import { Practice } from "@/components/ai/practice";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { icons, type IconName } from "@/components/icons";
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

  // Below the wide layout the contents and the assistant slide up over the lesson.
  const [panel, setPanel] = useState<"contents" | "assistant" | null>(null);
  const [bar, setBar] = useState<HTMLElement | null>(null);
  const [stepType, setStepType] = useState<string | null>(null);
  const [helper, setHelper] = useState<"chat" | "practice">("chat");

  const loading = <p role="status" className="py-6 text-fg-muted">{t("loading")}</p>;
  if (load && "error" in load) return <Notice text={t(load.error === "offline" ? "needDownload" : "noBook")} lang={lang} />;
  if (progress === null) return synced ? <Notice text={t("notStarted")} lang={lang} /> : loading;
  if (!content || !progress) return loading;
  if (!lesson) return synced ? <Notice text={t("noBook")} lang={lang} /> : loading;
  const saved = progress.byLesson.get(lesson.id);
  const next = lessons[lessons.indexOf(lesson) + 1];

  const unlocked = saved && lessonState(saved) !== "locked" ? saved : null;

  return (
    // data-wide: the shell gives this page more room for the three columns.
    <div data-wide className="flex flex-1 flex-col">
      <header className="sticky top-0 z-20 -mx-4 bg-bg px-4 pt-2 sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-1">
          <a href={`/${lang}`} aria-label={t("exit")} className={`${TOOL} -ml-2.5`}><icons.x /></a>
          <div className="min-w-0 flex-1 text-center xl:text-left">
            <h1 className="truncate leading-tight font-extrabold">{lesson.title}</h1>
            <p className="truncate text-xs font-semibold text-fg-muted">{content.bookTitle}</p>
          </div>
          <Tool icon="list" label={t("openContents")} onClick={() => setPanel("contents")} />
          {unlocked && <Tool icon="sparkles" label={t("openAssistant")} onClick={() => setPanel("assistant")} />}
        </div>
        <div ref={setBar} />
      </header>

      <div className="flex flex-1 flex-col xl:grid xl:grid-cols-[15rem_minmax(0,1fr)_20rem] xl:gap-8">
        <Panel title={t("contents")} open={panel === "contents"} onClose={() => setPanel(null)}>
          <Contents content={content} lessons={lessons} progress={progress.byLesson} currentId={lesson.id} shown={panel === "contents"}
            onOpen={(id) => { setPanel(null); open(id); }} />
        </Panel>
        <article className="mx-auto flex w-full max-w-2xl min-w-0 flex-1 flex-col">
          {!unlocked
            ? <p className="card mt-6 flex items-center gap-3 p-5 font-semibold text-fg-muted"><icons.lock className="shrink-0" />{t("locked")}</p>
            : <Steps key={lesson.id} db={db} profileId={profileId} content={content} lesson={lesson} saved={unlocked} bar={bar} onStep={setStepType}
                next={next && lessonState(progress.byLesson.get(next.id)) !== "locked" ? () => open(next.id) : undefined} />}
        </article>
        {unlocked && (
          <Panel title={t("tabAssistant")} open={panel === "assistant"} onClose={() => setPanel(null)}>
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
                    <div className={helper === "practice" ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
                      <Practice profileId={profileId} enrollmentId={unlocked.enrollmentId} lessonId={lesson.id} />
                    </div>
                  </div>
                </>
              )}
          </Panel>
        )}
      </div>
    </div>
  );
}

const TOOL = "grid size-11 shrink-0 place-items-center rounded-full text-fg-muted transition-colors hover:bg-surface-sunken hover:text-fg";

function Tool({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  const Icon = icons[icon];
  return <button type="button" aria-label={label} onClick={onClick} className={`${TOOL} xl:hidden`}><Icon /></button>;
}

/** A column of the wide layout; below it, a sheet that slides up. Always mounted, so nothing typed in it is lost. */
function Panel({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const t = useTranslations("reader");
  const close = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onCloseRef.current(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); opener?.focus({ preventScroll: true }); };
  }, [open]);
  return (
    <>
      {open && <div aria-hidden="true" onClick={onClose} className="fixed inset-0 z-30 bg-ink-950/45 xl:hidden" />}
      <aside aria-label={title} role={open ? "dialog" : undefined}
        className={`${open ? "max-xl:sheet-up flex" : "hidden xl:flex"} flex-col gap-3 bg-surface p-4 max-xl:fixed max-xl:inset-x-0 max-xl:bottom-0 max-xl:z-40 max-xl:h-[82dvh] max-xl:rounded-t-sheet max-xl:pb-[max(1rem,env(safe-area-inset-bottom))] xl:sticky xl:top-24 xl:mt-6 xl:h-[calc(100dvh-8rem)] xl:rounded-card xl:border xl:border-line`}>
        <div className="flex min-h-11 shrink-0 items-center justify-between gap-3">
          <h2 className="font-extrabold">{title}</h2>
          <button ref={close} type="button" aria-label={t("close")} onClick={onClose} className={`${TOOL} xl:hidden`}><icons.x /></button>
        </div>
        {children}
      </aside>
    </>
  );
}

function Steps({ db, profileId, content, lesson, saved, bar, next, onStep }: {
  db: TilchiDb; profileId: string; content: EditionContent; lesson: OfflineLesson; saved: LessonProgressRow; bar: HTMLElement | null; next?: () => void;
  onStep: (type: string) => void;
}) {
  const t = useTranslations("reader");
  const last = lesson.steps.length - 1;
  // Continue where this learner stopped; a finished lesson starts over from the top.
  const [index, setIndex] = useState(() => (saved.completedAt ? 0 : Math.max(0, Math.min(saved.stepIndex, last))));
  const [answered, setAnswered] = useState(false);
  const { enrollmentId } = saved;

  useEffect(() => { void recordStep(db, enrollmentId, lesson.id, index); }, [db, enrollmentId, lesson.id, index]);

  const step = lesson.steps[index];
  const type = step?.type;
  useEffect(() => { if (type) onStep(type); }, [type, onStep]);
  if (!step) return <p className="card p-5 text-fg-muted">{t("emptyLesson")}</p>;
  const go = (i: number) => { setIndex(i); setAnswered(false); window.scrollTo({ top: 0 }); };
  // While there is a question to answer, "Tekshirish" is the main button, not this one.
  const asking = (step.type === "exercise" || step.type === "quiz") && !answered;

  return (
    <>
      {bar && createPortal(
        <nav aria-label={t("steps")} className="flex items-center gap-1 pb-1">
          {lesson.steps.map((s, i) => (
            <button key={s.id} type="button" onClick={() => go(i)} aria-current={i === index ? "step" : undefined}
              aria-label={`${i + 1}. ${t(`step_${s.type}`)}`} className="min-w-0 flex-1 py-2.5">
              <span className="block h-2 overflow-hidden rounded-full bg-line">
                <span className={`block h-full origin-left rounded-full transition-transform duration-500 ease-glide ${i === index ? "bg-accent" : "bg-primary"} ${i <= index || saved.completedAt ? "" : "scale-x-0"}`} />
              </span>
            </button>
          ))}
          <span aria-hidden="true" className="ml-1.5 text-xs font-bold text-fg-muted tabular-nums">{t("stepOf", { n: index + 1, total: lesson.steps.length })}</span>
        </nav>, bar)}
      <section key={step.id} className="rise flex-1 space-y-5 pt-6 pb-10">
        <h2 className="text-title font-black">{t(`step_${step.type}`)}</h2>
        <StepView content={content} lesson={lesson} step={step} where={{ db, profileId, enrollmentId, lessonId: lesson.id, stepId: step.id, onAnswered: setAnswered }} />
        {saved.completedAt && <p className="flex items-center gap-2 font-bold text-success"><icons.check strokeWidth={3} />{t("lessonDone")}</p>}
      </section>
      <div className="sticky bottom-0 z-10 -mx-4 flex gap-3 border-t border-line bg-bg px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:mx-0 sm:px-0">
        <button type="button" className="btn btn-secondary px-4" aria-label={t("prev")} disabled={index === 0} onClick={() => go(index - 1)}><icons.arrowLeft /></button>
        {index < last
          ? <button type="button" className={`btn flex-1 ${asking ? "btn-secondary" : "btn-primary"}`} onClick={() => go(index + 1)}>{t("next")}</button>
          : saved.completedAt && next && <button type="button" className="btn btn-primary flex-1" onClick={next}>{t("nextLesson")}<icons.arrowRight width={18} height={18} /></button>}
      </div>
    </>
  );
}

const MARK: Record<LessonState, IconName> = { done: "check", open: "play", locked: "lock" };

function Contents({ content, lessons, progress, currentId, shown, onOpen }: {
  content: EditionContent; lessons: OfflineLesson[]; progress: Map<string, LessonProgressRow>; currentId: string; shown: boolean; onOpen: (id: string) => void;
}) {
  const t = useTranslations("reader");
  const done = lessons.filter((l) => progress.get(l.id)?.completedAt).length;
  const list = useRef<HTMLDivElement>(null);
  // A long book scrolls inside its own column; keep the open lesson in sight there, without moving the page.
  useEffect(() => {
    const box = list.current, item = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!box || !item) return;
    const top = item.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + item.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top - box.clientHeight / 3;
  }, [currentId, shown]);
  return (
    <>
      <p className="text-sm font-semibold text-fg-muted">{t("lessonsDone", { done, total: lessons.length })}</p>
      <div ref={list} className="relative min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain">
        {[...content.chapters].sort((a, b) => a.order - b.order).map((c) => (
          <div key={c.id}>
            <p className="px-2 pb-1 text-sm font-extrabold text-fg-muted">{c.title}</p>
            <ul>
              {lessons.filter((l) => l.chapterId === c.id).map((l) => {
                const s = lessonState(progress.get(l.id));
                const Mark = icons[MARK[s]];
                return (
                  <li key={l.id}>
                    <button type="button" disabled={s === "locked"} aria-current={l.id === currentId ? "page" : undefined}
                      onClick={() => { onOpen(l.id); }}
                      className={`flex min-h-11 w-full items-center gap-2 rounded-control px-2 text-left text-sm disabled:text-fg-subtle ${l.id === currentId ? "bg-primary-soft font-extrabold text-primary-soft-fg" : "font-semibold enabled:hover:bg-surface-sunken"}`}>
                      <Mark width={16} height={16} className={`shrink-0 ${s === "done" ? "text-success" : ""}`} />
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
    </>
  );
}

function Notice({ text, lang }: { text: string; lang: string }) {
  const t = useTranslations("reader");
  return (
    <div className="card my-6 space-y-4 p-5">
      <p className="font-semibold">{text}</p>
      <Link href={`/${lang}/kitoblar`} className="btn btn-primary">{t("toBooks")}</Link>
    </div>
  );
}
