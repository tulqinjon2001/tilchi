"use client";
import { useEffect, useRef, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { icons } from "@/components/icons";
import { Markdown } from "@/components/player/markdown";
import { useChat } from "./use-chat";

const SUGGESTIONS = ["suggestExplain", "suggestExamples", "suggestMistakes"] as const;

/** The lesson assistant. Online only: the model runs on the server side of the app. */
export function ChatPanel({ profileId, enrollmentId, lessonId }: { profileId: string; enrollmentId: string; lessonId: string }) {
  const t = useTranslations("assistant");
  const { online, messages, draft, setDraft, busy, problem, send } = useChat("/api/ai/chat", { profileId, enrollmentId, lessonId });
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages, busy]);

  const submit = (e: FormEvent) => { e.preventDefault(); void send(draft); };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div ref={list} aria-live="polite" className="max-h-[55dvh] min-h-24 flex-1 space-y-3 overflow-y-auto xl:max-h-none">
        {messages?.length === 0 && !busy && (
          <div className="space-y-2">
            <p className="text-sm text-fg-muted">{t("empty")}</p>
            {SUGGESTIONS.map((key) => (
              <button key={key} type="button" disabled={!online} onClick={() => void send(t(key))}
                className="block min-h-11 w-full rounded-control border-2 border-line px-3 text-left text-sm font-semibold enabled:hover:bg-surface-sunken disabled:opacity-50">
                {t(key)}
              </button>
            ))}
          </div>
        )}
        {messages?.map((m, i) =>
          m.role === "user" ? (
            <p key={i} className="ml-6 rounded-card bg-primary-soft p-3 text-sm font-semibold whitespace-pre-line text-primary-soft-fg">{m.content}</p>
          ) : (
            <div key={i} className="mr-2 space-y-2 rounded-card bg-surface-sunken p-3 break-words">
              {/darslikdan tashqari/i.test(m.content) && (
                <p className="inline-block rounded-full bg-accent-soft px-3 py-1 text-xs font-bold text-accent-text">{t("offTextbook")}</p>
              )}
              <Markdown text={m.content} className="text-sm" />
            </div>
          ),
        )}
        {busy && messages?.at(-1)?.role === "user" && <p role="status" className="text-sm text-fg-muted">{t("thinking")}</p>}
      </div>

      {!online && <p role="status" className="text-sm font-semibold text-fg-muted">{t("offline")}</p>}
      {problem && <p role="alert" className="text-sm font-semibold text-danger">{t(problem)}</p>}

      <form onSubmit={submit} className="flex items-end gap-2">
        <textarea className="field min-h-12 min-w-0 flex-1 resize-none" rows={2} maxLength={1000} value={draft} disabled={!online}
          aria-label={t("question")} placeholder={t("question")} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(draft); } }} />
        <button type="submit" className="btn btn-primary shrink-0 px-3.5" aria-label={t("send")} disabled={busy || !online || !draft.trim()}>
          <icons.arrowRight width={20} height={20} />
        </button>
      </form>
      <p className="text-xs text-fg-subtle">{t("privacy")}</p>
    </div>
  );
}
