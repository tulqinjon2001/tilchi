import type { EditionContent } from "@/lib/content-types";
import { collectAudio } from "@/lib/content-types";
import type { EditionRow, TilchiDb } from "./db";

export const AUDIO_CACHE = "tilchi-audio-v1"; // same cache the service worker reads (src/app/sw.ts)

export class DownloadError extends Error {
  constructor(public code: "offline" | "unauthorized" | "not_enrolled" | "server", message: string) { super(message); }
}

export type Progress = { done: number; total: number; failed: number };
type CacheLike = Pick<Cache, "match" | "put" | "delete">;
type Deps = { fetch?: typeof fetch; cache?: CacheLike | null; concurrency?: number; onProgress?: (p: Progress) => void; signal?: AbortSignal };

const openAudioCache = async (): Promise<CacheLike | null> => (typeof caches === "undefined" ? null : caches.open(AUDIO_CACHE));

export async function readDownload(db: TilchiDb, editionId: string): Promise<EditionRow | undefined> {
  return db.editions.get(editionId);
}

async function fetchContent(profileId: string, editionId: string, f: typeof fetch, etag?: string, signal?: AbortSignal) {
  let res: Response;
  try {
    res = await f(`/api/content/editions/${editionId}?profileId=${encodeURIComponent(profileId)}`, {
      credentials: "same-origin", signal, headers: etag ? { "if-none-match": `"${etag}"` } : undefined,
    });
  } catch { throw new DownloadError("offline", "Internet yo‘q"); }
  if (res.status === 401) throw new DownloadError("unauthorized", "Qaytadan kiring");
  if (res.status === 403 || res.status === 404) throw new DownloadError("not_enrolled", "Kitob topilmadi");
  if (res.status === 304) return null;
  if (!res.ok) throw new DownloadError("server", "Server xatosi");
  return (await res.json()) as EditionContent;
}

async function pool<T>(items: T[], size: number, fn: (x: T) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => { while (next < items.length) await fn(items[next++]!); }));
}

/**
 * Save an edition for offline use: the content goes to Dexie first (lessons are usable at once),
 * then the audio into Cache Storage, three files at a time. Files already cached are skipped, so
 * a retry after a dropped connection only fetches what is missing. Safe to call again to update.
 */
export async function downloadEdition(db: TilchiDb, profileId: string, editionId: string, deps: Deps = {}): Promise<EditionRow> {
  const f = deps.fetch ?? fetch;
  const content = await fetchContent(profileId, editionId, f, undefined, deps.signal);
  if (!content) throw new DownloadError("server", "Bo‘sh javob");
  const audio = collectAudio(content);
  const previous = await db.editions.get(editionId);
  let row: EditionRow = { editionId, version: content.version, etag: content.etag, savedAt: new Date().toISOString(), content, audio, audioFailed: previous?.audioFailed ?? [] };
  await db.editions.put(row);

  // Ask the browser not to evict our data. Never awaited: in some browsers this waits for a permission prompt.
  try { void navigator.storage?.persist?.().catch(() => {}); } catch { /* unsupported */ }

  const cache = deps.cache === undefined ? await openAudioCache() : deps.cache;
  const failed: string[] = [];
  let done = 0;
  const tick = () => deps.onProgress?.({ done, total: audio.length, failed: failed.length });
  tick();
  if (cache) {
    await pool(audio, deps.concurrency ?? 3, async (url) => {
      try {
        if (deps.signal?.aborted) throw new Error("aborted");
        if (!(await cache.match(url, { ignoreVary: true }))) {
          const r = await f(url, { signal: deps.signal });
          if (!r.ok) throw new Error(String(r.status));
          await cache.put(url, r); // a full 200 response: the service worker answers Range requests from it
        }
      } catch { failed.push(url); }
      done++; tick();
    });
  }
  row = { ...row, audioFailed: failed };
  await db.editions.put(row);
  return row;
}

/** True when the server has a newer copy than the one on this device (one conditional request). */
export async function updateAvailable(db: TilchiDb, profileId: string, editionId: string, f: typeof fetch = fetch): Promise<boolean> {
  const cur = await db.editions.get(editionId);
  if (!cur) return false;
  try { return (await fetchContent(profileId, editionId, f, cur.etag)) !== null; } catch { return false; }
}

/** Remove a download. Audio shared with another downloaded edition is kept. */
export async function removeDownload(db: TilchiDb, editionId: string, cacheArg?: CacheLike | null) {
  const cur = await db.editions.get(editionId);
  if (!cur) return;
  await db.editions.delete(editionId);
  const cache = cacheArg === undefined ? await openAudioCache() : cacheArg;
  if (!cache) return;
  const stillUsed = new Set((await db.editions.toArray()).flatMap((e) => e.audio));
  await Promise.all(cur.audio.filter((u) => !stillUsed.has(u)).map((u) => cache.delete(u, { ignoreVary: true })));
}
