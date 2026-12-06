"use client";
import { useMemo, useState, useTransition } from "react";
import { privatePayload, stepTypes, toPublicPayload, type StepType } from "@tilchi/content-schema";
import { STEP_LABEL } from "@/lib/step-templates";
import { UploadControl } from "./upload-field";
import { createStepAction, deleteStepAction, moveStepAction, saveStepAction } from "@/server/admin/actions";

export type StepRow = { id: string; type: StepType; payload: unknown };
export type LessonWord = { id: string; lemma: string; translation: string };

type Field = { key: string; label: string; area?: boolean };
/** Types that have a plain form; the others (quiz, exercise, listen items…) are edited as JSON. */
const FORMS: Partial<Record<StepType, Field[]>> = {
  material: [{ key: "text", label: "Matn", area: true }, { key: "pageRef", label: "Kitob sahifasi" }],
  explain: [{ key: "markdown", label: "Tushuntirish (o‘zbekcha)", area: true }],
  grammar: [{ key: "rule", label: "Qoida", area: true }],
  speak: [{ key: "prompt", label: "Topshiriq" }, { key: "targetText", label: "Aytiladigan matn" }],
};

/** Key-order independent form (Postgres jsonb reorders keys), for "unsaved changes" detection. */
const canon = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));

const HAS_AUDIO: StepType[] = ["material", "listen", "speak"];

function validate(type: StepType, text: string): { value?: unknown; errors: string[] } {
  let value: unknown;
  try { value = JSON.parse(text); } catch (e) { return { errors: ["JSON sintaksis xatosi: " + (e instanceof Error ? e.message : "")] }; }
  const r = privatePayload[type].safeParse(value);
  if (!r.success) return { value, errors: r.error.issues.map((i) => (i.path.length ? i.path.join(".") + ": " : "") + i.message) };
  return { value, errors: [] };
}

function StepCard({ lessonId, step, index, count, words, locked }: { lessonId: string; step: StepRow; index: number; count: number; words: LessonWord[]; locked: boolean }) {
  const initial = useMemo(() => JSON.stringify(step.payload, null, 2), [step.payload]);
  const [text, setText] = useState(initial);
  const [tab, setTab] = useState<"form" | "json" | "preview">(FORMS[step.type] || step.type === "vocab" ? "form" : "json");
  const [msg, setMsg] = useState<{ error?: string; saved?: boolean }>({});
  const [pending, start] = useTransition();
  const check = validate(step.type, text);
  const dirty = check.value === undefined ? text !== initial : canon(check.value) !== canon(step.payload);
  const obj = (check.value ?? {}) as Record<string, unknown>;

  const setField = (key: string, v: unknown) => setText(JSON.stringify({ ...obj, [key]: v === "" ? undefined : v }, null, 2));
  const run = (fn: () => Promise<{ error?: string }>, ok?: () => void) => start(async () => {
    const r = await fn();
    setMsg(r.error ? { error: r.error } : { saved: true });
    if (!r.error) ok?.();
  });

  let preview = "";
  if (check.errors.length === 0) { try { preview = JSON.stringify(toPublicPayload(step.type, check.value), null, 2); } catch (e) { preview = String(e); } }

  const tabBtn = (t: typeof tab, label: string) => (
    <button type="button" onClick={() => setTab(t)} className={`rounded px-2 py-1 text-xs ${tab === t ? "bg-neutral-900 text-white" : "border"}`}>{label}</button>
  );

  return (
    <li className="space-y-3 rounded-lg border p-3" data-step={step.id}>
      <div className="flex flex-wrap items-center gap-2">
        <b className="text-sm">{index + 1}. {STEP_LABEL[step.type]}</b>
        <span className="text-xs text-neutral-400">{step.type}</span>
        <span className="flex-1" />
        {check.errors.length > 0 && <span className="text-xs text-red-600">{check.errors.length} ta xato</span>}
        {dirty && <span className="text-xs text-amber-700">saqlanmagan</span>}
        {!locked && (
          <>
            <button type="button" aria-label="Yuqoriga" disabled={pending || index === 0} onClick={() => run(() => moveStepAction(lessonId, step.id, -1))} className="rounded border px-2 text-sm disabled:opacity-30">↑</button>
            <button type="button" aria-label="Pastga" disabled={pending || index === count - 1} onClick={() => run(() => moveStepAction(lessonId, step.id, 1))} className="rounded border px-2 text-sm disabled:opacity-30">↓</button>
            <button type="button" disabled={pending} onClick={() => confirm("Bosqich o‘chirilsinmi?") && run(() => deleteStepAction(lessonId, step.id))} className="rounded border border-red-300 px-2 text-sm text-red-700">O‘chirish</button>
          </>
        )}
      </div>

      <div className="flex gap-1">
        {(FORMS[step.type] || step.type === "vocab") && tabBtn("form", "Forma")}
        {tabBtn("json", "JSON")}
        {tabBtn("preview", "Mijoz ko‘rinishi")}
      </div>

      {HAS_AUDIO.includes(step.type) && tab !== "preview" && (
        <div className="space-y-1">
          <span className="text-sm font-medium">Audio{step.type === "listen" ? " *" : ""}</span>
          <UploadControl kind="audio" disabled={locked} value={typeof obj.audioUrl === "string" ? obj.audioUrl : ""} onChange={(v) => setField("audioUrl", v)} />
        </div>
      )}

      {tab === "form" && FORMS[step.type] && (
        <div className="space-y-2">
          {FORMS[step.type]!.map((f) => {
            const val = typeof obj[f.key] === "string" ? (obj[f.key] as string) : "";
            const cls = "w-full rounded border px-3 py-2 text-sm disabled:bg-neutral-100";
            return (
              <label key={f.key} className="block space-y-1 text-sm">
                <span className="font-medium">{f.label}</span>
                {f.area
                  ? <textarea rows={4} value={val} disabled={locked} onChange={(e) => setField(f.key, e.target.value)} className={cls} />
                  : <input value={val} disabled={locked} onChange={(e) => setField(f.key, e.target.value)} className={cls} />}
              </label>
            );
          })}
          {step.type === "explain" && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" disabled={locked} checked={obj.offTextbook === true} onChange={(e) => setField("offTextbook", e.target.checked)} />
              Darslikdan tashqari (o‘quvchiga shunday belgilanadi)
            </label>
          )}
          {step.type === "grammar" && <p className="text-xs text-neutral-500">Jadval va misollar JSON bo‘limida tahrirlanadi.</p>}
        </div>
      )}

      {tab === "form" && step.type === "vocab" && (
        <div className="space-y-1">
          {words.length === 0 && <p className="text-sm text-neutral-500">Avval darsga so‘z biriktiring (sahifaning “Dars so‘zlari” bo‘limi).</p>}
          {words.map((w) => {
            const ids = Array.isArray(obj.wordIds) ? (obj.wordIds as string[]) : [];
            return (
              <label key={w.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" disabled={locked} checked={ids.includes(w.id)}
                  onChange={(e) => setField("wordIds", e.target.checked ? [...ids, w.id] : ids.filter((i) => i !== w.id))} />
                <b>{w.lemma}</b> <span className="text-neutral-500">{w.translation}</span>
              </label>
            );
          })}
        </div>
      )}

      {tab === "json" && (
        <textarea value={text} spellCheck={false} disabled={locked} onChange={(e) => setText(e.target.value)} rows={Math.min(24, Math.max(6, text.split("\n").length + 1))}
          className="w-full rounded border bg-neutral-50 px-3 py-2 font-mono text-xs disabled:bg-neutral-100" aria-label="JSON" />
      )}

      {tab === "preview" && (
        check.errors.length === 0
          ? <div><p className="mb-1 text-xs text-neutral-500">O‘quvchi qurilmasiga aynan shu yuboriladi. Javob kalitlari yo‘q.</p><pre className="overflow-auto rounded bg-neutral-50 p-3 text-xs">{preview}</pre></div>
          : <p className="text-sm text-neutral-500">Avval xatolarni tuzating.</p>
      )}

      {check.errors.length > 0 && (
        <ul role="list" className="list-disc space-y-0.5 pl-5 text-xs text-red-700">{check.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
      )}
      {msg.error && <p role="alert" className="whitespace-pre-line text-xs text-red-600">{msg.error}</p>}

      {!locked && (
        <div className="flex items-center gap-3">
          <button type="button" disabled={pending || !dirty || check.errors.length > 0}
            onClick={() => run(() => saveStepAction(lessonId, step.id, text))}
            className="rounded bg-[#065e67] px-4 py-1.5 text-sm text-white disabled:opacity-40">{pending ? "…" : "Saqlash"}</button>
          {dirty && <button type="button" onClick={() => { setText(initial); setMsg({}); }} className="text-sm underline">Bekor qilish</button>}
          {msg.saved && !dirty && <span role="status" className="text-sm text-green-700">Saqlandi</span>}
        </div>
      )}
    </li>
  );
}

export function StepEditor({ lessonId, steps, words, locked }: { lessonId: string; steps: StepRow[]; words: LessonWord[]; locked: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const add = (t: StepType) => start(async () => { const r = await createStepAction(lessonId, t); setError(r.error ?? null); });
  return (
    <div className="space-y-3">
      {steps.length === 0 && <p className="text-sm text-red-700">Bosqich yo‘q. Nashr uchun kamida material, tushuntirish va test kerak.</p>}
      <ol className="space-y-3">
        {steps.map((s, i) => (
          // keyed by id only: the card keeps its own state (status message, open tab) across saves
          <StepCard key={s.id} lessonId={lessonId} step={s} index={i} count={steps.length} words={words} locked={locked} />
        ))}
      </ol>
      {!locked && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">Bosqich qo‘shish:</span>
          {stepTypes.map((t) => (
            <button key={t} type="button" disabled={pending} onClick={() => add(t)} className="rounded border px-2 py-1 text-xs hover:bg-neutral-50">+ {STEP_LABEL[t]}</button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
