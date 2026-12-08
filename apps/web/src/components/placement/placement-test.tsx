"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { ItemAnswer } from "@tilchi/content-schema";
import { Item } from "@/components/player/item";
import { getDb } from "@/lib/offline/db";
import { syncOnce } from "@/lib/offline/sync";
import { covers } from "@/lib/placement";
import { emptyAnswer, isComplete } from "@/lib/player/answers";
import type { PlacementReply } from "@/server/placement/run";

type Sent = { questionId: string; answer: ItemAnswer | null };
type Failure = "offline" | "no_questions" | "restart" | "failed";

/** The test needs the server for every question (it holds the answer keys), so it is online only. */
export function PlacementTest({ lang, profileId }: { lang: string; profileId: string }) {
  const t = useTranslations("placement");
  const seed = useRef("");
  const sent = useRef<Sent[]>([]);
  const [turn, setTurn] = useState<PlacementReply | null>(null);
  const [draft, setDraft] = useState<ItemAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  async function ask(answers: Sent[]) {
    setBusy(true);
    setFailure(null);
    try {
      const res = await fetch("/api/placement", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ profileId, languageCode: lang, seed: seed.current, answers }),
      });
      if (!res.ok) {
        const { error } = (await res.json().catch(() => ({}))) as { error?: string };
        setFailure(error === "no_questions" || error === "restart" ? error : "failed");
        return;
      }
      const reply = (await res.json()) as PlacementReply;
      sent.current = answers;
      setTurn(reply);
      setDraft(reply.done ? null : emptyAnswer(reply.question.item));
      // Bring the new level to the device, so home and progress show it.
      if (reply.done) void syncOnce(getDb(profileId), profileId).catch(() => {});
    } catch {
      setFailure("offline");
    } finally {
      setBusy(false);
    }
  }

  function start() {
    seed.current = crypto.randomUUID();
    setTurn(null);
    void ask([]);
  }

  const answer = (a: ItemAnswer | null) => {
    if (turn && !turn.done) void ask([...sent.current, { questionId: turn.question.id, answer: a }]);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-title font-black">{t("title")}</h1>

      {failure && (
        <div role="alert" className="card space-y-3 p-5">
          <p className="font-semibold">{t(`error_${failure}`)}</p>
          {failure === "restart" && <button type="button" className="btn btn-secondary" onClick={start}>{t("restart")}</button>}
        </div>
      )}

      {!turn && (
        <section className="card space-y-4 p-5">
          <p>{t("intro")}</p>
          <button type="button" className="btn btn-primary w-full sm:w-auto" onClick={start} disabled={busy}>{busy ? t("loading") : t("start")}</button>
        </section>
      )}

      {turn && !turn.done && draft && (
        <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); if (isComplete(turn.question.item, draft)) answer(draft); }}>
          <p className="text-sm font-semibold text-fg-muted">{t("question", { n: turn.number })}</p>
          <Item key={turn.question.id} item={turn.question.item} value={draft} onChange={setDraft} disabled={busy} />
          <div className="flex flex-wrap gap-3">
            <button className="btn btn-primary" disabled={busy || !isComplete(turn.question.item, draft)}>{t("answer")}</button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => answer(null)}>{t("dontKnow")}</button>
          </div>
        </form>
      )}

      {turn?.done && (
        <>
          <section className="card space-y-2 p-5 text-center">
            <p className="font-semibold text-fg-muted">{t("yourLevel")}</p>
            <p className="text-flashcard font-black">{turn.level}</p>
            <p className="text-fg-muted">{t(`level_${turn.level}`)}</p>
          </section>
          <section aria-labelledby="recommended" className="space-y-3">
            <h2 id="recommended" className="text-xl font-extrabold">{t(turn.books.some((b) => covers(b, turn.level)) || !turn.books.length ? "recommended" : "nearest")}</h2>
            {turn.books.length === 0 && <p className="card p-5 text-fg-muted">{t("noBooks")}</p>}
            {turn.books.map((b) => (
              <Link key={b.slug} href={`/${lang}/kitoblar/${b.slug}`} className="card flex items-center justify-between gap-3 p-4">
                <span className="font-extrabold">{b.title}</span>
                <span className="shrink-0 text-sm font-semibold text-fg-muted">{b.levelFrom}–{b.levelTo}</span>
              </Link>
            ))}
          </section>
          <button type="button" className="btn btn-secondary" onClick={start} disabled={busy}>{t("retake")}</button>
        </>
      )}
    </div>
  );
}
