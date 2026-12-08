"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useOnline } from "@/lib/use-online";
import type { WeakTopic } from "@/server/ai/mistakes";

/** Topics the learner gets wrong most, with the lesson to go back to. Needs a connection. */
export function WeakTopics({ lang, profileId }: { lang: string; profileId: string }) {
  const t = useTranslations("progress");
  const online = useOnline();
  const [topics, setTopics] = useState<WeakTopic[] | "failed" | null>(null);

  useEffect(() => {
    if (!online) return;
    const abort = new AbortController();
    fetch(`/api/ai/weak?profileId=${encodeURIComponent(profileId)}&lang=${lang}`, { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { topics: WeakTopic[] }) => setTopics(d.topics))
      .catch(() => { if (!abort.signal.aborted) setTopics("failed"); });
    return () => abort.abort();
  }, [lang, profileId, online]);

  const note = Array.isArray(topics)
    ? topics.length ? null : t("weakNone")
    : !online ? t("weakOffline") : topics === "failed" ? t("weakFailed") : t("loading");

  return (
    <section aria-labelledby="weak" className="card space-y-3 p-5">
      <h2 id="weak" className="text-xl font-extrabold">{t("weak")}</h2>
      {note && <p className="text-fg-muted">{note}</p>}
      {Array.isArray(topics) && topics.length > 0 && (
        <ul className="space-y-3">
          {topics.map((w) => (
            <li key={w.tag} className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold">{w.label}</p>
                <p className="text-sm text-fg-muted">{t("weakCount", { n: w.count })}</p>
              </div>
              <Link href={`/${lang}/oqish?nashr=${w.editionId}&dars=${w.lessonId}`} className="btn btn-secondary max-w-full">
                <span className="truncate">{t("weakOpen", { lesson: w.lessonTitle })}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
