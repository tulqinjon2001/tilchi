"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { ItemAnswer, ItemPublic } from "@tilchi/content-schema";
import { celebrate } from "@/components/motion/effects";
import { stagger } from "@/lib/stagger";
import type { TilchiDb } from "@/lib/offline/db";
import { recordAttempt } from "@/lib/offline/mutations";
import { syncOnce } from "@/lib/offline/sync";
import type { OpResult } from "@/lib/sync/ops";
import { emptyAnswer, isComplete } from "@/lib/player/answers";
import { useLive } from "@/lib/use-live";
import { Item } from "./item";

export type Where = { db: TilchiDb; profileId: string; enrollmentId: string; lessonId: string; stepId: string; onAnswered?: (yes: boolean) => void };

/** Send right away when possible; offline the background loop sends it later. */
function push(w: Where) {
  if (navigator.onLine) void syncOnce(w.db, w.profileId).catch(() => {});
}

/** One exercise (or listening question), checked by the server. */
export function Exercise({ item, itemIndex, number, ...w }: Where & { item: ItemPublic; itemIndex: number; number?: number }) {
  const t = useTranslations("reader");
  const [value, setValue] = useState<ItemAnswer>(() => emptyAnswer(item));
  const [sent, setSent] = useState<string | null>(null);
  const status = useLive(async () => {
    if (!sent) return null;
    return { correct: (await w.db.attempts.get(sent))?.isCorrect, rejected: (await w.db.outbox.get(sent))?.status === "rejected" };
  }, [sent]);

  async function submit() {
    const { db, enrollmentId, lessonId, stepId } = w;
    setSent(await recordAttempt(db, { enrollmentId, lessonId, stepId, itemIndex, answer: value }));
    push(w);
    w.onAnswered?.(true);
  }

  return (
    <div className="space-y-3">
      <Item item={item} value={value} onChange={setValue} disabled={!!sent} verdict={status?.correct} number={number} />
      {!sent && <button type="button" className="btn btn-primary w-full sm:w-auto" disabled={!isComplete(item, value)} onClick={submit}>{t("check")}</button>}
      {sent && status?.correct === undefined && !status?.rejected && <p role="status" className="text-sm text-fg-muted">{t("savedPending")}</p>}
      {status?.rejected && <p role="alert" className="text-sm text-danger">{t("notAccepted")}</p>}
      {sent && <button type="button" className="btn btn-secondary" onClick={() => { setSent(null); setValue(emptyAnswer(item)); w.onAnswered?.(false); }}>{t("again")}</button>}
    </div>
  );
}

/** The final quiz: answered as a whole, scored by the server, which also unlocks the next lesson. */
export function Quiz({ items, passScore, ...w }: Where & { items: ItemPublic[]; passScore: number }) {
  const t = useTranslations("reader");
  const blank = () => items.map(emptyAnswer);
  const [values, setValues] = useState<ItemAnswer[]>(blank);
  const [busy, setBusy] = useState(false);
  const [sentNow, setSentNow] = useState(false);
  const key = `lastRun:${w.enrollmentId}:${w.stepId}`;
  const run = useLive(async () => {
    const runId = (await w.db.meta.get(key))?.value as string | undefined;
    if (!runId) return null;
    const result = (await w.db.meta.get(`quiz:${runId}`))?.value as OpResult["quiz"];
    const rejected = await w.db.outbox.where("status").equals("rejected").filter((o) => o.op.type === "attempt" && o.op.runId === runId).count();
    return { result, rejected: rejected > 0 };
  }, [key]);

  // Celebrate the result that just came in, not one seen again on a later visit.
  const passedNow = sentNow && !!run?.result?.passed;
  const arrived = sentNow && !!run?.result;
  useEffect(() => { if (arrived) window.scrollTo({ top: 0, behavior: "smooth" }); }, [arrived]);
  useEffect(() => { if (passedNow) celebrate(); }, [passedNow]);

  if (run === undefined) return null; // still reading the device database

  const result = run?.result;
  const waiting = !!run && !result && !run.rejected;

  async function submit() {
    setBusy(true);
    setSentNow(true);
    const { db, enrollmentId, lessonId, stepId } = w;
    const runId = crypto.randomUUID();
    for (const [itemIndex, answer] of values.entries()) await recordAttempt(db, { enrollmentId, lessonId, stepId, itemIndex, runId, answer });
    await db.meta.put({ key, value: runId });
    setBusy(false);
    push(w);
  }
  async function retry() {
    setValues(blank());
    setSentNow(false);
    await w.db.meta.delete(key);
  }

  return (
    <div className="space-y-8">
      <p className="text-sm font-semibold text-fg-muted">{t("passNeeded", { pct: Math.round(passScore * 100) })}</p>

      {result && (
        <div role="status" className={`pop flex flex-wrap items-end justify-between gap-5 rounded-sheet p-6 ${result.passed ? "bg-success-soft text-success-soft-fg" : "bg-danger-soft text-danger-soft-fg"}`}>
          <div>
            <p className="text-flashcard font-black">{t("score", { pct: Math.round(result.score * 100) })}</p>
            <p className="font-semibold">{result.passed ? t("passed") : t("failed")}</p>
          </div>
          {/* One bar for each question: tall when right. */}
          <div aria-hidden="true" className="flex h-16 items-end gap-1.5">
            {result.correct.map((ok, i) => <span key={i} style={stagger(i)} className={`grow-up w-3 rounded-full ${ok ? "h-full bg-success" : "h-1/3 bg-danger"}`} />)}
          </div>
        </div>
      )}
      {waiting && <p role="status" className="rounded-card bg-info-soft p-4 font-semibold text-info-soft-fg">{t("quizPending")}</p>}
      {run?.rejected && <p role="alert" className="text-danger">{t("notAccepted")}</p>}

      {items.map((item, i) => (
        <Item key={i} item={item} number={i + 1} value={values[i]!} disabled={!!run || busy} verdict={result?.correct[i]}
          onChange={(a) => setValues((v) => v.map((x, j) => (j === i ? a : x)))} />
      ))}

      {!run
        ? <button type="button" className="btn btn-primary w-full" disabled={busy || !items.every((it, i) => isComplete(it, values[i]!))} onClick={submit}>{t("submitQuiz")}</button>
        : <button type="button" className="btn btn-secondary w-full" onClick={retry}>{t("again")}</button>}
    </div>
  );
}
