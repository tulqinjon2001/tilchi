"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { CASES, NOUN_BY_ID, type CaseId, type Num } from "@tilchi/lang-ru/cases";
import { buildCaseDrill, buildVerbDrill, plain, sameForm, type DrillQuestion } from "@tilchi/lang-ru/drill";
import { TENSES, VERB_BY_ID, type Tense } from "@tilchi/lang-ru/verbs";
import { icons } from "@/components/icons";
import { celebrate } from "@/components/motion/effects";
import { SpeakButton } from "@/components/player/audio";
import { Stressed } from "@/components/player/stressed";
import { addDrillStats, DRILL_STATS, drillTopic, weakTopics, type DrillStats } from "@/lib/drill-stats";
import { warmOfflinePages } from "@/lib/offline/caches";
import { getDb } from "@/lib/offline/db";
import { recordDrill } from "@/lib/offline/mutations";
import { syncOnce } from "@/lib/offline/sync";
import { stagger } from "@/lib/stagger";
import { useLive } from "@/lib/use-live";
import { useStudyTime } from "@/lib/use-study-time";
import { Keyboard } from "./keyboard";
import { Pill } from "./parts";

type Answer = { q: DrillQuestion; text: string; ok: boolean };
type Kind = "verb" | "case";
const COUNTS = [10, 20, 30];
const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

/** Choose what to practise, answer generated questions, see the mistakes. Works with no network. */
export function Drill({ profileId }: { profileId: string }) {
  const t = useTranslations("grammar");
  const db = useMemo(() => getDb(profileId), [profileId]);
  // From the address bar: this page may be served from cache for any query.
  const [target, setTarget] = useState<{ kind: Kind; word?: string } | null>(null);
  const [questions, setQuestions] = useState<DrillQuestion[] | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [tenses, setTenses] = useState<Tense[]>(["present", "past", "future"]);
  const [cases, setCases] = useState<CaseId[]>(CASES.map((c) => c.id));
  const [numbers, setNumbers] = useState<Num[]>(["sg"]);
  const [adjectives, setAdjectives] = useState(false);
  const [onlyWeak, setOnlyWeak] = useState(false);
  const [count, setCount] = useState(10);
  const [run, setRun] = useState(0);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search), kind: Kind = p.get("tur") === "kelishik" ? "case" : "verb", word = p.get("soz") ?? "";
    setTarget({ kind, word: (kind === "verb" ? VERB_BY_ID : NOUN_BY_ID)[word] ? word : undefined });
    void warmOfflinePages("ru");
    void syncOnce(db, profileId).catch(() => {});
  }, [db, profileId]);

  const data = useLive(async () => ({
    learnerId: (await db.learners.toArray()).find((l) => l.languageCode === "ru")?.id,
    stats: ((await db.meta.get(DRILL_STATS))?.value ?? {}) as DrillStats,
  }), [db]);
  useStudyTime(db, data?.learnerId);

  const learnerId = data?.learnerId;
  const finish = useCallback(async (all: Answer[]) => {
    setAnswers(all);
    const old = ((await db.meta.get(DRILL_STATS))?.value ?? {}) as DrillStats;
    await db.meta.put({ key: DRILL_STATS, value: addDrillStats(old, all.map((a) => ({ ref: a.q.ref, ok: a.ok }))) });
    if (!learnerId) return;
    await recordDrill(db, learnerId, all.map((a) => ({ ref: a.q.ref, text: a.text })));
    if (navigator.onLine) void syncOnce(db, profileId).catch(() => {});
  }, [db, learnerId, profileId]);

  if (!target || !data) return <p role="status" className="py-6 text-fg-muted">{t("loading")}</p>;
  const { kind, word } = target;
  const weak = weakTopics(data.stats, kind);

  /** `only`: the verbs or cases of the last mistakes. */
  function start(only?: string[]) {
    const topics = only ?? (onlyWeak && weak.length ? weak : undefined);
    setQuestions(kind === "verb"
      ? buildVerbDrill({ tenses, verbs: topics ?? (word ? [word] : undefined) }, count)
      : buildCaseDrill({ cases: topics ? (topics as CaseId[]) : cases, numbers, adjectives, nouns: word ? [word] : undefined }, count));
    setAnswers([]);
    setRun((n) => n + 1);
    window.scrollTo({ top: 0 });
  }
  const back = `/ru/grammatika/${kind === "verb" ? "fellar" : "kelishiklar"}`;

  if (questions?.length && !answers.length) return <Session key={run} questions={questions} back={back} onFinish={finish} />;
  if (questions?.length) return <Result answers={answers} back={back} onAgain={() => start()} onMistakes={(topics) => start(topics)} onSetup={() => setQuestions(null)} />;

  const wordName = word && (kind === "verb" ? VERB_BY_ID[word]!.inf : NOUN_BY_ID[word]!.sg[0]!);
  const ready = kind === "verb" ? tenses.length > 0 : numbers.length > 0 && (cases.length > 0 || onlyWeak);
  return (
    <div className="flex flex-1 flex-col">
      <header className="pt-3"><Exit href={back} label={t("exit")} /></header>
      <div className="mx-auto w-full max-w-xl space-y-7 py-5">
        <h1 className="text-title font-black">{t(kind === "verb" ? "verbDrill" : "caseDrill")}{wordName && <>: <Stressed text={wordName} /></>}</h1>
        {!word && weak.length > 0 && (
          <Choice label={t("what")}>
            <Pill on={!onlyWeak} onClick={() => setOnlyWeak(false)}>{t("everything")}</Pill>
            <Pill on={onlyWeak} onClick={() => setOnlyWeak(true)}>{t(kind === "verb" ? "weakVerbs" : "weakCases", { n: weak.length })}</Pill>
          </Choice>
        )}
        {kind === "verb" ? (
          <Choice label={t("tenses")}>
            {TENSES.map((x) => <Pill key={x.id} on={tenses.includes(x.id)} onClick={() => setTenses(toggle(tenses, x.id))}>{x.label}</Pill>)}
          </Choice>
        ) : (
          <>
            {!onlyWeak && <Choice label={t("cases")}>{CASES.map((c) => <Pill key={c.id} on={cases.includes(c.id)} onClick={() => setCases(toggle(cases, c.id))}>{c.uz}</Pill>)}</Choice>}
            <Choice label={t("number")}>
              <Pill on={numbers.includes("sg")} onClick={() => setNumbers(toggle(numbers, "sg"))}>{t("singular")}</Pill>
              <Pill on={numbers.includes("pl")} onClick={() => setNumbers(toggle(numbers, "pl"))}>{t("plural")}</Pill>
            </Choice>
            <Choice label={t("words")}>
              <Pill on={!adjectives} onClick={() => setAdjectives(false)}>{t("nounsOnly")}</Pill>
              <Pill on={adjectives} onClick={() => setAdjectives(true)}>{t("nounsAdjectives")}</Pill>
            </Choice>
          </>
        )}
        <Choice label={t("count")}>{COUNTS.map((n) => <Pill key={n} on={count === n} onClick={() => setCount(n)}>{n}</Pill>)}</Choice>
        {questions && <p role="alert" className="font-semibold text-danger">{t("nothing")}</p>}
        <button type="button" className="btn btn-primary w-full" disabled={!ready} onClick={() => start()}>{t("start")}</button>
      </div>
    </div>
  );
}

const Exit = ({ href, label }: { href: string; label: string }) => (
  <Link href={href} aria-label={label} className="-ml-2.5 grid size-11 shrink-0 place-items-center rounded-full text-fg-muted hover:bg-surface-sunken hover:text-fg"><icons.x /></Link>
);

function Choice({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="space-y-2.5">
      <p className="font-extrabold">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Session({ questions, back, onFinish }: { questions: DrillQuestion[]; back: string; onFinish: (a: Answer[]) => void }) {
  const t = useTranslations("grammar");
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [checked, setChecked] = useState<Answer | null>(null);
  const [text, setText] = useState("");
  const [keys, setKeys] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const at = answers.length - (checked ? 1 : 0);
  const q = questions[at]!;
  const typing = !q.options;

  // Enter moves on; on a phone the page is not covered by the keyboard until the field is touched.
  useEffect(() => {
    if (checked) nextButton.current?.focus();
    else if (typing && window.matchMedia("(hover: hover)").matches) input.current?.focus();
  }, [checked, typing, at]);

  const answer = useCallback((given: string) => {
    if (checked || !given.trim()) return;
    const a = { q, text: given.trim(), ok: sameForm(given, q.answer) };
    setChecked(a);
    setAnswers((all) => [...all, a]);
  }, [checked, q]);

  function next() {
    if (answers.length === questions.length) return onFinish(answers);
    setChecked(null);
    setText("");
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const option = q.options?.[Number(e.key) - 1];
      if (option && !checked && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) answer(option);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, checked, answer]);

  const verb = q.ref.k === "verb";
  const tone = checked ? (checked.ok ? "border-success text-success" : "border-danger text-danger") : "border-line-strong";
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center gap-3 pt-3">
        <Exit href={back} label={t("exit")} />
        <h1 className="sr-only">{t(verb ? "verbDrill" : "caseDrill")}</h1>
        <div aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-line">
          <div className="h-full origin-left rounded-full bg-primary transition-transform duration-500 ease-glide" style={{ transform: `scaleX(${answers.length / questions.length})` }} />
        </div>
        <p className="text-sm font-bold text-fg-muted">{t("progress", { n: at + 1, total: questions.length })}</p>
      </header>

      <div key={at} className="mx-auto my-auto w-full max-w-xl space-y-6 py-6">
        <section className="pop space-y-4 text-center">
          <p className="text-fg-muted">{t(q.form ? (verb ? "askPerson" : "askCase") : verb ? "askVerb" : "askNoun")}</p>
          <p lang="ru" className="font-stress text-[1.75rem] leading-snug font-black text-balance break-words sm:text-flashcard">
            {q.form ? <Stressed text={q.form} /> : (
              <>
                <Stressed text={q.before} />
                <span className={`inline-block min-w-24 border-b-4 px-1 ${tone} ${checked ? (checked.ok ? "pop" : "shake") : ""}`}>{checked ? <Stressed text={checked.ok ? q.answer : checked.text} /> : "\u00a0"}</span>
                <Stressed text={q.after} />
              </>
            )}
          </p>
          <p className="flex flex-wrap items-center justify-center gap-2 text-sm font-semibold">
            {(!verb || !q.form) && <span className="rounded-full bg-primary-soft px-3 py-1 text-primary-soft-fg"><span lang="ru" className="font-stress"><Stressed text={q.base} /></span> · {q.meaning}</span>}
            <span className="rounded-full bg-info-soft px-3 py-1 text-info-soft-fg">{q.label}</span>
            {q.note && <span className="rounded-full bg-accent-soft px-3 py-1 text-accent-text">{q.note}</span>}
          </p>
        </section>

        {q.options && (
          <div className={`grid gap-2.5 ${verb ? "grid-cols-2" : "sm:grid-cols-2"}`}>
            {q.options.map((o) => {
              const right = checked && o === q.answer, wrong = checked && !checked.ok && o === checked.text;
              return (
                <button key={o} type="button" disabled={!!checked} onClick={() => answer(o)}
                  className={`min-h-14 rounded-button border-2 px-4 py-2 font-stress font-semibold break-words transition-[transform,background-color,border-color] duration-300 ease-spring enabled:hover:border-primary enabled:active:scale-[0.98] disabled:cursor-default ${
                    right ? "border-success bg-success-soft text-success-soft-fg" : wrong ? "border-danger bg-danger-soft text-danger-soft-fg" : "border-line bg-surface"}`}>
                  <Stressed text={o} />
                </button>
              );
            })}
          </div>
        )}

        {typing && !checked && (
          <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); answer(text); }}>
            <input ref={input} className="field text-center text-lesson font-semibold" lang="ru" value={text} maxLength={100} placeholder={t("typeRussian")} aria-label={t("typeRussian")}
              autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} onChange={(e) => setText(e.target.value)} />
            {keys && <Keyboard label={t("keyboard")} erase={t("erase")} space={t("space")} onKey={(c) => setText((s) => (s + c).slice(0, 100))} onErase={() => setText((s) => s.slice(0, -1))} />}
            <button type="submit" className="btn btn-primary w-full" disabled={!text.trim()}>{t("check")}</button>
            <button type="button" aria-expanded={keys} className="mx-auto block min-h-11 px-4 text-sm font-bold text-primary" onClick={() => setKeys(!keys)}>{t(keys ? "hideKeyboard" : "showKeyboard")}</button>
          </form>
        )}

        {checked && (
          <div className="rise space-y-3">
            <div role="status" className={`flex items-center gap-3 rounded-card p-4 ${checked.ok ? "bg-success-soft text-success-soft-fg" : "bg-danger-soft text-danger-soft-fg"}`}>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold">{checked.ok ? t("right") : <>{t("rightAnswer")}: <span className="font-stress"><Stressed text={q.answer} /></span></>}</p>
                <p><span lang="ru" className="font-stress"><Stressed text={q.full} /></span> — {q.uz}</p>
              </div>
              <SpeakButton text={plain(q.full)} lang="ru" />
            </div>
            <p className="rounded-card bg-surface-sunken p-4 text-sm"><Stressed text={q.rule} /></p>
            <button ref={nextButton} type="button" className="btn btn-primary w-full" onClick={next}>{t(answers.length === questions.length ? "result" : "next")}</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Result({ answers, back, onAgain, onMistakes, onSetup }: { answers: Answer[]; back: string; onAgain: () => void; onMistakes: (topics: string[]) => void; onSetup: () => void }) {
  const t = useTranslations("grammar");
  const wrong = answers.filter((a) => !a.ok), right = answers.length - wrong.length;
  const good = right / answers.length >= 0.8;
  useEffect(() => { window.scrollTo({ top: 0 }); if (good) celebrate(); }, [good]);
  const topics = [...new Set(wrong.map((a) => drillTopic(a.q.ref).split(":")[1]!))];
  return (
    <div className="flex flex-1 flex-col">
      <header className="pt-3"><Exit href={back} label={t("exit")} /></header>
      <div className="mx-auto w-full max-w-xl space-y-5 py-5">
        <section role="status" className="pop flex flex-wrap items-end justify-between gap-5 rounded-sheet bg-hero p-6 text-white">
          <div>
            <h1 className="text-flashcard font-black">{t("score", { right, total: answers.length })}</h1>
            <p className="font-semibold text-brand-100">{t(wrong.length ? "scoreHint" : "perfect")}</p>
          </div>
          <div aria-hidden="true" className="flex h-16 items-end gap-1">
            {answers.map((a, i) => <span key={i} style={stagger(i)} className={`grow-up w-1.5 rounded-full ${a.ok ? "h-full bg-sun-400" : "h-1/3 bg-white/40"}`} />)}
          </div>
        </section>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {topics.length > 0 && <button type="button" className="btn btn-primary" onClick={() => onMistakes(topics)}>{t("mistakes")}</button>}
          <button type="button" className={`btn ${topics.length ? "btn-secondary" : "btn-primary"}`} onClick={onAgain}>{t("again")}</button>
        </div>
        {wrong.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-lg font-extrabold">{t("review")}</h2>
            <ul className="card divide-y divide-line">
              {wrong.map((a, i) => (
                <li key={i} className="p-4">
                  <p lang="ru" className="font-stress font-extrabold"><Stressed text={a.q.full} /></p>
                  <p className="text-sm text-fg-muted">{a.q.uz}</p>
                  <p className="mt-1 font-stress text-sm font-semibold"><span className="sr-only">{t("yours")}: </span><s className="text-danger"><Stressed text={a.text} /></s> <span className="text-success"><Stressed text={a.q.answer} /></span></p>
                </li>
              ))}
            </ul>
          </section>
        )}
        <button type="button" className="mx-auto block min-h-11 px-4 text-sm font-bold text-primary" onClick={onSetup}>{t("settings")}</button>
      </div>
    </div>
  );
}
