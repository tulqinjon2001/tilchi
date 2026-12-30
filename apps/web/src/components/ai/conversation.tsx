"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { icons } from "@/components/icons";
import { Markdown } from "@/components/player/markdown";
import { speakText } from "@/lib/speak";
import { spokenPart } from "@/lib/spoken-part";
import { useRecorder, type RecordProblem } from "@/lib/voice-recorder";
import type { SuggestedWord } from "@/server/ai/words";
import { HandsFree } from "./hands-free";
import { Typing } from "./typing";
import { useChat } from "./use-chat";

/** Things to open with, in the language being learned. */
const OPENERS: Record<string, string[]> = {
  en: ["Hello! Let’s talk.", "Ask me about my family.", "Let’s talk about my day."],
  ru: ["Привет! Давай поговорим.", "Спроси меня о моей семье.", "Давай поговорим о моём дне."],
};

/** Free conversation by text or voice. Online only. */
export function Conversation({ lang, profileId }: { lang: string; profileId: string }) {
  const t = useTranslations("conversation");
  const ta = useTranslations("assistant");
  const { online, messages, draft, setDraft, busy, problem, send, startOver } = useChat("/api/ai/conversation", { profileId, lang });
  const [voiceProblem, setVoiceProblem] = useState<RecordProblem | "failed" | "nothing" | "limit" | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  async function transcribe(audio: Blob): Promise<string> {
    const form = new FormData();
    form.set("profileId", profileId);
    form.set("lang", lang);
    form.set("audio", audio, "speech");
    const res = await fetch("/api/ai/stt", { method: "POST", body: form });
    if (!res.ok) throw new Error(res.status === 429 ? "limit" : String(res.status));
    return ((await res.json()) as { text: string }).text;
  }

  // From the microphone button, what was said lands in the text box to be checked before sending.
  const recorder = useRecorder(async (audio) => {
    setTranscribing(true);
    try {
      const text = await transcribe(audio);
      if (text) setDraft((d) => `${d} ${text}`.trim().slice(0, 1000));
      else setVoiceProblem("nothing");
    } catch (e) {
      setVoiceProblem(e instanceof Error && e.message === "limit" ? "limit" : "failed");
    }
    setTranscribing(false);
  });

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages, busy]);

  const submit = (e: FormEvent) => { e.preventDefault(); void send(draft); };
  const record = async () => {
    setVoiceProblem(null);
    setVoiceProblem(await recorder.start());
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title font-black">{t("title")}</h1>
        {!!messages?.length && <button type="button" className="btn btn-secondary" disabled={busy || handsFree} onClick={startOver}>{t("new")}</button>}
      </header>

      <div className="card space-y-3 p-4">
        <div ref={list} aria-live="polite" className="max-h-[55dvh] min-h-48 space-y-3 overflow-y-auto">
          {messages?.length === 0 && !busy && (
            <div className="space-y-2">
              <p className="text-fg-muted">{t("empty")}</p>
              {OPENERS[lang]?.map((text) => (
                <button key={text} type="button" lang={lang} disabled={!online || handsFree} onClick={() => void send(text)}
                  className="block min-h-11 w-full rounded-control border-2 border-line px-3 text-left font-semibold enabled:hover:bg-surface-sunken disabled:opacity-50">
                  {text}
                </button>
              ))}
            </div>
          )}
          {messages?.map((m, i) =>
            m.role === "user" ? (
              <p key={i} className="from-right ml-auto w-fit max-w-[85%] rounded-[1.35rem] rounded-br-md bg-hero px-4 py-3 font-semibold break-words whitespace-pre-line text-white">{m.content}</p>
            ) : (
              <Reply key={i} text={m.content} lang={lang} profileId={profileId} done={!busy || i < messages.length - 1} canPlay={!handsFree} />
            ),
          )}
          {busy && messages?.at(-1)?.role === "user" && <Typing label={ta("thinking")} />}
        </div>

        {!online && <p role="status" className="text-sm font-semibold text-fg-muted">{t("offline")}</p>}
        {problem && <p role="alert" className="text-sm font-semibold text-danger">{ta(problem)}</p>}
        {voiceProblem && <p role="alert" className="text-sm font-semibold text-danger">{t(`voice_${voiceProblem}`)}</p>}
        {(recorder.state === "recording" || transcribing) && (
          <p role="status" className="text-sm font-semibold text-fg-muted">{t(transcribing ? "transcribing" : "listening")}</p>
        )}

        <HandsFree lang={lang} ready={online && !busy && messages !== null && recorder.state === "idle" && !transcribing}
          transcribe={transcribe} send={send} onActive={setHandsFree} />

        <form onSubmit={submit} className={handsFree ? "hidden" : "flex items-end gap-2"}>
          {recorder.state === "recording" ? (
            <button type="button" className="btn btn-primary shrink-0 px-3.5" aria-label={t("stopRecording")} onClick={recorder.stop}>
              <span aria-hidden="true" className="block size-5 animate-pulse rounded-sm bg-current" />
            </button>
          ) : (
            <button type="button" className="btn btn-secondary shrink-0 px-3.5" aria-label={t("record")} onClick={() => void record()}
              disabled={!online || recorder.state !== "idle" || transcribing}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0" /><path d="M12 17v5" />
              </svg>
            </button>
          )}
          <textarea className="field min-h-12 min-w-0 py-2.5 flex-1 resize-none" rows={2} maxLength={1000} lang={lang} value={draft} disabled={!online}
            aria-label={t("message")} placeholder={t("message")} onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(draft); } }} />
          <button type="submit" className="btn btn-primary shrink-0 px-3.5" aria-label={ta("send")} disabled={busy || !online || !draft.trim()}>
            <icons.arrowRight width={20} height={20} />
          </button>
        </form>
        <p className="text-xs text-fg-subtle">{t("privacy")}</p>
      </div>
    </div>
  );
}

type Added = "adding" | "added" | "duplicate" | "failed";

/** One reply: read it aloud, or pick words from it for the vocabulary. */
function Reply({ text, lang, profileId, done, canPlay }: { text: string; lang: string; profileId: string; done: boolean; canPlay: boolean }) {
  const t = useTranslations("conversation");
  const [words, setWords] = useState<SuggestedWord[] | "loading" | "failed" | "limit" | null>(null);
  const [added, setAdded] = useState<Record<string, Added>>({});

  const post = (url: string, body: object) =>
    fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ profileId, ...body }) });

  async function pick() {
    setWords("loading");
    const res = await post("/api/ai/words", { lang, text: spokenPart(text).slice(0, 3000) }).catch(() => null);
    setWords(res?.ok ? ((await res.json()) as { words: SuggestedWord[] }).words : res?.status === 429 ? "limit" : "failed");
  }

  async function add(w: SuggestedWord) {
    setAdded((a) => ({ ...a, [w.word]: "adding" }));
    const res = await post("/api/cards", { languageCode: lang, front: w.word, back: w.translation, source: "ai" }).catch(() => null);
    const error = res && !res.ok ? ((await res.json().catch(() => ({}))) as { error?: string }).error : null;
    setAdded((a) => ({ ...a, [w.word]: res?.ok ? "added" : error === "duplicate" ? "duplicate" : "failed" }));
  }

  return (
    <div className="from-left w-fit max-w-[92%] space-y-2 rounded-[1.35rem] rounded-bl-md bg-surface-sunken px-4 py-3 break-words">
      <Markdown text={text} className="text-base" />
      {done && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="min-h-11 rounded-full bg-surface px-4 text-sm font-bold disabled:opacity-50" disabled={!canPlay} onClick={() => void speakText(spokenPart(text), lang)}>{t("listen")}</button>
          <button type="button" className="min-h-11 rounded-full bg-surface px-4 text-sm font-bold disabled:opacity-50" disabled={Array.isArray(words) || words === "loading"} onClick={() => void pick()}>
            {words === "loading" ? t("picking") : t("pickWords")}
          </button>
        </div>
      )}
      {(words === "failed" || words === "limit") && <p role="alert" className="text-sm font-semibold text-danger">{t(words === "limit" ? "pickLimit" : "pickFailed")}</p>}
      {Array.isArray(words) && !words.length && <p className="text-sm text-fg-muted">{t("noWords")}</p>}
      {Array.isArray(words) && words.length > 0 && (
        <ul className="space-y-1">
          {words.map((w) => {
            const state = added[w.word];
            return (
              <li key={w.word} className="flex items-center justify-between gap-2 rounded-control bg-surface p-2">
                <p className="min-w-0 text-sm"><span lang={lang} className="font-extrabold">{w.word}</span> <span className="text-fg-muted">— {w.translation}</span></p>
                {state === "added" || state === "duplicate" ? (
                  <span role="status" className="shrink-0 text-sm font-bold text-success">{t(state)}</span>
                ) : (
                  <button type="button" className="btn btn-secondary shrink-0" disabled={state === "adding"} onClick={() => void add(w)} aria-label={t("addWord", { word: w.word })}>
                    {state === "failed" ? t("retry") : t("add")}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
