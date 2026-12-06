"use client";
import { useState, useTransition } from "react";
import { formatPairs } from "@/lib/ai-text";
import { addCasesAction, deleteCaseAction, draftGuideAction, runEvalAction, saveGuideAction, updateCaseAction } from "@/server/admin/actions";
import type { CaseResult, EvalSummary } from "@/server/ai/eval";

export type GuideValues = { goals: string; grammarNotes: string; scopeLimits: string; mistakes: string; answerKeys: string };
export type CaseRow = { id: string; question: string; expected: string; lastPassed: boolean | null; lastRunAt: string | null };

const area = "w-full rounded border px-3 py-2 text-sm disabled:bg-neutral-100";

function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return <span className="block"><span className="text-sm font-medium">{children}</span>{hint && <span className="block text-xs text-neutral-500">{hint}</span>}</span>;
}

export function AiEditor({ lessonId, initial, hasGuide, cases, locked, canRun }: {
  lessonId: string; initial: GuideValues; hasGuide: boolean; cases: CaseRow[]; locked: boolean; canRun: boolean;
}) {
  const [g, setG] = useState<GuideValues>(initial);
  const [bulk, setBulk] = useState("");
  const [msg, setMsg] = useState<{ guide?: string; cases?: string; ai?: string; ok?: string }>({});
  const [results, setResults] = useState<{ summary: EvalSummary; results: CaseResult[] } | null>(null);
  const [busy, start] = useTransition();
  const set = (k: keyof GuideValues) => (e: React.ChangeEvent<HTMLTextAreaElement>) => setG({ ...g, [k]: e.target.value });
  const dirty = JSON.stringify(g) !== JSON.stringify(initial);

  const draft = () => start(async () => {
    setMsg({});
    const r = await draftGuideAction(lessonId);
    if (r.error || !r.draft) return setMsg({ ai: r.error });
    const d = r.draft;
    setG({
      goals: d.goals, grammarNotes: d.grammarNotes, scopeLimits: d.scopeLimits,
      mistakes: formatPairs(d.commonMistakes.map((m) => [m.mistake, m.explanation])),
      answerKeys: JSON.stringify(d.answerKeys, null, 2),
    });
    setBulk(formatPairs(d.evalCases.map((c) => [c.question, c.expected])));
    setMsg({ ok: `AI qoralamasi tayyor: qo‘llanma maydonlari to‘ldirildi va ${d.evalCases.length} ta savol qo‘shish maydoniga yozildi. Hammasini o‘qib chiqing, keyin saqlang.` });
  });
  const saveGuide = () => start(async () => {
    const r = await saveGuideAction(lessonId, g);
    setMsg(r.error ? { guide: r.error } : { ok: "Qo‘llanma saqlandi. Sinovni qayta o‘tkazing." });
  });
  const addCases = () => start(async () => {
    const r = await addCasesAction(lessonId, bulk);
    if (r.error) return setMsg({ cases: r.error });
    setBulk("");
    setMsg({ ok: `${r.added} ta savol qo‘shildi${r.skipped ? `, ${r.skipped} tasi takror` : ""}.` });
  });
  const run = () => start(async () => {
    setMsg({}); setResults(null);
    const r = await runEvalAction(lessonId);
    if (r.error || !r.summary) return setMsg({ ai: r.error });
    setResults({ summary: r.summary, results: r.results! });
  });

  return (
    <div className="space-y-6">
      {msg.ok && <p role="status" className="rounded bg-green-50 px-3 py-2 text-sm text-green-800">{msg.ok}</p>}
      {msg.ai && <p role="alert" className="whitespace-pre-line rounded bg-red-50 px-3 py-2 text-sm text-red-700">{msg.ai}</p>}

      <section className="space-y-4 rounded-lg border p-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">AI qo‘llanma</h2>
          <span className="flex-1" />
          {!locked && canRun && (
            <button type="button" disabled={busy} onClick={draft} className="rounded border px-3 py-1.5 text-sm disabled:opacity-50">
              {busy ? "…" : "AI qoralama"}
            </button>
          )}
        </div>
        <p className="text-xs text-neutral-500">Qo‘llanma o‘quvchilarga ko‘rsatilmaydi: u AI o‘qituvchiga dars doirasini aytadi. AI qoralamasi faqat taklif, uni o‘zingiz tekshirib saqlaysiz.</p>
        <label className="block space-y-1"><Label>Dars maqsadi va asosiy nuqtalar</Label><textarea rows={3} value={g.goals} onChange={set("goals")} disabled={locked} className={area} /></label>
        <label className="block space-y-1"><Label hint="Qoidalar o‘zbekcha, darslik atamalari bilan">Grammatika qoidalari</Label><textarea rows={5} value={g.grammarNotes} onChange={set("grammarNotes")} disabled={locked} className={area} /></label>
        <label className="block space-y-1"><Label hint="Shu darsgacha o‘tilgan so‘z va grammatika. AI undan chiqmasligi kerak">Chegara</Label><textarea rows={3} value={g.scopeLimits} onChange={set("scopeLimits")} disabled={locked} className={area} /></label>
        <label className="block space-y-1"><Label hint="Har qatorda: xato => izoh">Odatiy xatolar</Label><textarea rows={3} value={g.mistakes} onChange={set("mistakes")} disabled={locked} className={area} /></label>
        <label className="block space-y-1"><Label hint="JSON: mashq/test savollari va qabul qilinadigan javoblar">Javob kalitlari</Label><textarea rows={6} spellCheck={false} value={g.answerKeys} onChange={set("answerKeys")} disabled={locked} className={area + " font-mono text-xs"} /></label>
        {msg.guide && <p role="alert" className="whitespace-pre-line text-sm text-red-600">{msg.guide}</p>}
        {!locked && (
          <div className="flex items-center gap-3">
            <button type="button" disabled={busy} onClick={saveGuide} className="rounded bg-[#065e67] px-4 py-2 text-sm text-white disabled:opacity-50">Saqlash</button>
            {dirty && <span className="text-xs text-amber-700">saqlanmagan</span>}
            {!hasGuide && !dirty && <span className="text-xs text-red-700">Qo‘llanma hali yo‘q</span>}
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-lg border p-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">Oltin savollar ({cases.length})</h2>
          <span className="flex-1" />
          {!locked && canRun && (
            <button type="button" disabled={busy || !hasGuide || cases.length === 0 || dirty} onClick={run} title={dirty ? "Avval qo‘llanmani saqlang" : undefined}
              className="rounded bg-[#065e67] px-4 py-1.5 text-sm text-white disabled:opacity-40">{busy ? "Sinov ketmoqda…" : "Sinovni o‘tkazish"}</button>
          )}
        </div>
        {!canRun && !locked && <p className="text-xs text-amber-700">AI ulanmagan: sinov va qoralama uchun GEMINI_API_KEY kerak.</p>}

        {results && (
          <div className="rounded border bg-neutral-50 p-3 text-sm">
            <b>{Math.round(results.summary.rate * 100)}%</b> o‘tdi: {results.summary.passed} to‘g‘ri, {results.summary.failed} noto‘g‘ri{results.summary.errors ? `, ${results.summary.errors} xato (natija o‘zgarmadi)` : ""}.
            {results.summary.rate < 0.9 && <span className="text-red-700"> Nashr uchun kamida 90% kerak.</span>}
            <ul className="mt-2 space-y-2">
              {results.results.filter((r) => r.pass !== true).map((r) => (
                <li key={r.id} className="rounded border bg-white p-2 text-xs">
                  <b>{r.question}</b>
                  {r.error ? <p className="text-red-700">{r.error}</p> : <>
                    <p className="text-neutral-500">Kutilgan: {r.expected}</p>
                    <p>Javob: {r.answer}</p>
                    <p className="text-red-700">{r.reason}</p>
                  </>}
                </li>
              ))}
            </ul>
          </div>
        )}

        <ul className="space-y-1">
          {cases.map((c) => <CaseItem key={c.id + c.question + c.expected} c={c} lessonId={lessonId} locked={locked} />)}
        </ul>

        {!locked && (
          <div className="space-y-2">
            <label className="block space-y-1"><Label hint="Har qatorda: savol => kutilgan javob yoki baholash mezoni. 20–30 ta bo‘lsin">Savollar qo‘shish</Label>
              <textarea rows={5} value={bulk} onChange={(e) => setBulk(e.target.value)} className={area} placeholder="“I am” qachon ishlatiladi? => Birlik, 1-shaxs; “I am a student” misoli" /></label>
            {msg.cases && <p role="alert" className="whitespace-pre-line text-sm text-red-600">{msg.cases}</p>}
            <button type="button" disabled={busy || !bulk.trim()} onClick={addCases} className="rounded border px-4 py-1.5 text-sm disabled:opacity-50">Qo‘shish</button>
          </div>
        )}
      </section>
    </div>
  );
}

function CaseItem({ c, lessonId, locked }: { c: CaseRow; lessonId: string; locked: boolean }) {
  const [edit, setEdit] = useState(false);
  const [q, setQ] = useState(c.question);
  const [e, setE] = useState(c.expected);
  const [err, setErr] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const badge = c.lastPassed === null ? ["bg-neutral-100 text-neutral-600", "yurgizilmagan"] : c.lastPassed ? ["bg-green-100 text-green-800", "o‘tdi"] : ["bg-red-100 text-red-800", "o‘tmadi"];
  return (
    <li className="rounded border px-3 py-2 text-sm">
      {!edit ? (
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-0 flex-1"><b>{c.question}</b><p className="text-xs text-neutral-500">{c.expected}</p></div>
          <span className={`rounded-full px-2 py-0.5 text-xs ${badge[0]}`}>{badge[1]}</span>
          {!locked && (<>
            <button type="button" onClick={() => setEdit(true)} className="text-xs underline">Tahrirlash</button>
            <button type="button" disabled={busy} onClick={() => start(async () => { const r = await deleteCaseAction(lessonId, c.id); if (r.error) setErr(r.error); })} className="text-xs text-red-700 underline">O‘chirish</button>
          </>)}
        </div>
      ) : (
        <div className="space-y-2">
          <textarea rows={2} value={q} onChange={(x) => setQ(x.target.value)} className={area} aria-label="Savol" />
          <textarea rows={2} value={e} onChange={(x) => setE(x.target.value)} className={area} aria-label="Kutilgan javob" />
          <div className="flex gap-3">
            <button type="button" disabled={busy} onClick={() => start(async () => { const r = await updateCaseAction(lessonId, c.id, { question: q, expected: e }); if (r.error) setErr(r.error); else setEdit(false); })} className="rounded bg-[#065e67] px-3 py-1 text-xs text-white">Saqlash</button>
            <button type="button" onClick={() => { setEdit(false); setQ(c.question); setE(c.expected); setErr(null); }} className="text-xs underline">Bekor qilish</button>
          </div>
          <p className="text-xs text-amber-700">Tahrirlangan savolning natijasi bekor bo‘ladi, sinovni qayta o‘tkazing.</p>
        </div>
      )}
      {err && <p role="alert" className="text-xs text-red-600">{err}</p>}
    </li>
  );
}
