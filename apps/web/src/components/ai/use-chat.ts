"use client";
import { useEffect, useRef, useState } from "react";
import { useOnline } from "@/lib/use-online";

export type Message = { role: "user" | "assistant"; content: string };
export type ChatProblem = "failed" | "not_configured" | "limit";

/** A saved conversation with the model: loads its history and streams each reply. */
export function useChat(url: string, target: Record<string, string>) {
  const online = useOnline();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ChatProblem | null>(null);
  const abort = useRef<AbortController | null>(null);
  const fresh = useRef(false);
  const query = new URLSearchParams(target).toString();

  useEffect(() => {
    if (!online) return;
    let stale = false;
    void fetch(`${url}?${query}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ messages: Message[] }>) : { messages: [] }))
      .catch(() => ({ messages: [] }))
      // Never overwrite a conversation that has already started on screen.
      .then((r) => { if (!stale) setMessages((m) => m ?? r.messages); });
    return () => { stale = true; };
  }, [url, query, online]);

  // Leaving the page stops the reply; the server keeps what it had written.
  useEffect(() => () => abort.current?.abort(), []);

  /** Resolves with the whole reply, or null if there is none to show for it. */
  async function send(text: string): Promise<string | null> {
    const question = text.trim();
    if (!question || busy || !online) return null;
    const before = messages ?? [];
    const asked: Message[] = [...before, { role: "user", content: question }];
    setMessages(asked);
    setDraft("");
    setProblem(null);
    setBusy(true);
    abort.current = new AbortController();
    let reply = "";
    let complete = false;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...target, message: question, ...(fresh.current && { fresh: true }) }),
        signal: abort.current.signal,
      });
      if (!res.ok || !res.body) {
        const { error } = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(error);
      }
      fresh.current = false;
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (let part = await reader.read(); !part.done; part = await reader.read()) {
        reply += part.value;
        setMessages([...asked, { role: "assistant", content: reply }]);
      }
      complete = true;
    } catch (e) {
      if (abort.current.signal.aborted) return null;
      const code = e instanceof Error ? e.message : "";
      setProblem(code === "not_configured" || code === "limit" ? code : "failed");
      if (!reply) {
        setMessages(before);
        setDraft(question); // so it can simply be sent again
      }
    }
    setBusy(false);
    return complete && reply ? reply : null;
  }

  /** Clear the screen; the server opens a new conversation with the next message. */
  function startOver() {
    fresh.current = true;
    setMessages([]);
    setProblem(null);
  }

  return { online, messages, draft, setDraft, busy, problem, send, startOver };
}
