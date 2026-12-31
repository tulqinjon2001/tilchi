/**
 * Drop runtime caches that may hold pages rendered for the signed-in user (HTML, RSC, API).
 * Kept: the precached app shell and lesson audio (public content, expensive to re-download).
 */
export async function clearUserCaches() {
  if (typeof caches === "undefined") return;
  const keep = (name: string) => name.includes("precache") || name.startsWith("tilchi-audio");
  await Promise.all((await caches.keys()).filter((k) => !keep(k)).map((k) => caches.delete(k)));
}

export const PAGE_CACHE = "tilchi-pages"; // same name as in src/app/sw.ts

/** Keep copies of the study pages, so lessons and review open with no network at all. */
export async function warmOfflinePages(languageCode: string) {
  if (process.env.NODE_ENV !== "production" || typeof caches === "undefined" || !navigator.onLine) return;
  const grammar = languageCode === "ru" ? ["/grammatika", "/grammatika/fellar", "/grammatika/kelishiklar", "/mashq"] : [];
  for (const url of ["", "/oqish", "/takrorlash", "/lugat", "/progress", ...grammar].map((p) => `/${languageCode}${p}`)) {
    try {
      const res = await fetch(url, { headers: { accept: "text/html" } });
      if (res.ok && !res.redirected) await (await caches.open(PAGE_CACHE)).put(url, res);
    } catch { /* try again next time */ }
  }
}
