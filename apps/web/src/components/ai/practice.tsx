"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { ItemAnswer, ItemPublic } from "@tilchi/content-schema";
import { Item } from "@/components/player/item";
import { emptyAnswer, isComplete } from "@/lib/player/answers";
import { useOnline } from "@/lib/use-online";
import type { PracticeSet } from "@/server/ai/practice";

type Where = { profileId: string; enrollmentId: string; lessonId: string };

const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

/** Extra exercises made by the AI and checked by the server. Practice only: nothing is scored. */
export function Practice(where: Where) {
  const t = useTranslations("assistant");
  const online = useOnline();
  const [set, setSet] = useState<PracticeSet | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<"practiceFailed" | "practiceLimit" | null>(null);

  async function make() {
    setBusy(true);
    setFailed(null);
    const res = await post("/api/ai/practice", where).catch(() => null);
    if (res?.ok) setSet((await res.json()) as PracticeSet);
    else setFailed(res?.status === 429 ? "practiceLimit" : "practiceFailed");
    setBusy(false);
  }

  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
      {!set && <p className="text-sm text-fg-muted">{t("practiceIntro")}</p>}
      {set?.items.map((item, i) => (
        <Question key={`${set.setId}:${i}`} profileId={where.profileId} setId={set.setId} item={item} index={i} />
      ))}
      {!online && <p role="status" className="text-sm font-semibold text-fg-muted">{t("offline")}</p>}
      {failed && <p role="alert" className="text-sm font-semibold text-danger">{t(failed)}</p>}
      <button type="button" className="btn btn-primary w-full" disabled={busy || !online} onClick={() => void make()}>
        {busy ? t("practiceMaking") : set ? t("practiceMore") : t("practiceMake")}
      </button>
    </div>
  );
}

function Question({ profileId, setId, item, index }: { profileId: string; setId: string; item: ItemPublic; index: number }) {
  const t = useTranslations("assistant");
  const reader = useTranslations("reader");
  const [value, setValue] = useState<ItemAnswer>(() => emptyAnswer(item));
  const [result, setResult] = useState<{ correct: boolean; solution: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function check() {
    setBusy(true);
    setFailed(false);
    const res = await post("/api/ai/practice/check", { profileId, setId, itemIndex: index, answer: value }).catch(() => null);
    if (res?.ok) setResult((await res.json()) as { correct: boolean; solution: string });
    else setFailed(true);
    setBusy(false);
  }

  return (
    <form className="space-y-3 rounded-card border-2 border-line p-3 text-sm" onSubmit={(e) => { e.preventDefault(); if (!result && isComplete(item, value)) void check(); }}>
      <Item item={item} value={value} onChange={setValue} disabled={busy || !!result} verdict={result?.correct} number={index + 1} />
      {result && !result.correct && <p className="font-semibold">{t("solution", { answer: result.solution })}</p>}
      {failed && <p role="alert" className="font-semibold text-danger">{t("failed")}</p>}
      {!result && <button type="submit" className="btn btn-secondary" disabled={busy || !isComplete(item, value)}>{reader("check")}</button>}
    </form>
  );
}
