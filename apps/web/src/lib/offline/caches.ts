/**
 * Drop runtime caches that may hold pages rendered for the signed-in user (HTML, RSC, API).
 * Kept: the precached app shell and lesson audio (public content, expensive to re-download).
 */
export async function clearUserCaches() {
  if (typeof caches === "undefined") return;
  const keep = (name: string) => name.includes("precache") || name.startsWith("tilchi-audio");
  await Promise.all((await caches.keys()).filter((k) => !keep(k)).map((k) => caches.delete(k)));
}

export const READER_CACHE = "tilchi-reader"; // same name as in src/app/sw.ts

/** Keep a copy of the reader page, so downloaded lessons open with no network at all. */
export async function warmReader(languageCode: string) {
  if (typeof caches === "undefined" || !navigator.onLine) return;
  try {
    const url = `/${languageCode}/oqish`;
    const res = await fetch(url, { headers: { accept: "text/html" } });
    if (res.ok && !res.redirected) await (await caches.open(READER_CACHE)).put(url, res);
  } catch { /* try again next time */ }
}
