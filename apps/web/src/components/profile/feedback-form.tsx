"use client";
import { useState, useTransition, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { sendFeedbackAction } from "@/server/profile/actions";

export function FeedbackForm({ max }: { max: number }) {
  const t = useTranslations("feedback");
  const [text, setText] = useState("");
  const [result, setResult] = useState<"sent" | "invalid" | "limit" | "failed" | null>(null);
  const [pending, start] = useTransition();

  function submit(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await sendFeedbackAction(text).catch(() => "failed" as const);
      setResult(r);
      if (r === "sent") setText("");
    });
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-5">
      <h2 className="text-xl font-extrabold">{t("title")}</h2>
      <label className="block space-y-1 font-bold">{t("label")}
        <textarea className="field min-h-28 py-3" value={text} maxLength={max} onChange={(e) => { setText(e.target.value); setResult(null); }} />
      </label>
      {result && <p role="status" className={`font-semibold ${result === "sent" ? "text-success" : "text-danger"}`}>{t(result)}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending || text.trim().length < 3}>{t("send")}</button>
    </form>
  );
}
