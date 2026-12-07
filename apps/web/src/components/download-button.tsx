"use client";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { warmOfflinePages } from "@/lib/offline/caches";
import { getDb } from "@/lib/offline/db";
import { DownloadError, downloadEdition, readDownload, removeDownload, updateAvailable, type Progress } from "@/lib/offline/download";

type View = { ready: boolean; audioFailed: number; audioTotal: number; savedAt?: string; update: boolean };

/** Offline download of an enrolled edition: content into IndexedDB, audio into Cache Storage. */
export function DownloadButton({ profileId, editionId }: { profileId: string; editionId: string }) {
  const t = useTranslations("catalog");
  const [view, setView] = useState<View | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const db = getDb(profileId);
    const row = await readDownload(db, editionId);
    const update = row && navigator.onLine ? await updateAvailable(db, profileId, editionId) : false;
    setView({ ready: !!row, audioFailed: row?.audioFailed.length ?? 0, audioTotal: row?.audio.length ?? 0, savedAt: row?.savedAt, update });
  }, [profileId, editionId]);
  useEffect(() => { void refresh(); }, [refresh]);

  async function start() {
    setError(null); setProgress({ done: 0, total: 0, failed: 0 });
    try {
      const row = await downloadEdition(getDb(profileId), profileId, editionId, { onProgress: setProgress });
      await warmOfflinePages(row.content.languageCode);
    } catch (e) {
      setError(e instanceof DownloadError ? (e.code === "offline" ? t("dlOffline") : e.code === "unauthorized" ? t("dlAuth") : t("dlFail")) : t("dlFail"));
    } finally { setProgress(null); await refresh(); }
  }

  if (!view) return null;
  const busy = progress !== null;
  return (
    <section aria-labelledby="oflayn" className="card space-y-3 p-5">
      <h2 id="oflayn" className="text-xl font-extrabold">{t("dlTitle")}</h2>
      {!view.ready && !busy && <p className="text-sm text-fg-muted">{t("dlHint")}</p>}
      {view.ready && !busy && (
        <p className="text-sm font-semibold text-brand-700">
          ✓ {t("dlReady")} <span className="font-normal text-fg-muted">· {t("dlAudio", { n: view.audioTotal - view.audioFailed })}{view.savedAt && ` · ${t("dlSaved", { date: new Date(view.savedAt).toLocaleDateString("uz-Latn-UZ") })}`}</span>
        </p>
      )}
      {view.ready && view.update && !busy && <p className="text-sm font-semibold text-sun-600">{t("dlUpdate")}</p>}
      {view.ready && view.audioFailed > 0 && !busy && <p className="text-sm text-red-600">{t("dlAudioMissing", { n: view.audioFailed })}</p>}
      {busy && (
        <div role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done}>
          <p className="text-sm font-semibold">{t("dlBusy", { done: progress.done, total: progress.total })}</p>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-brand-100"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 5}%` }} /></div>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {!view.ready && <button type="button" disabled={busy} onClick={start} className="btn btn-primary">{t("dlStart")}</button>}
        {view.ready && (view.update || view.audioFailed > 0) && <button type="button" disabled={busy} onClick={start} className="btn btn-primary">{view.update ? t("dlUpdateBtn") : t("dlRetry")}</button>}
        {view.ready && <button type="button" disabled={busy} onClick={async () => { await removeDownload(getDb(profileId), editionId); await refresh(); }} className="btn btn-secondary">{t("dlRemove")}</button>}
      </div>
    </section>
  );
}
