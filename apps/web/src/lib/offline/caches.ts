/**
 * Drop runtime caches that may hold pages rendered for the signed-in user (HTML, RSC, API).
 * Kept: the precached app shell and lesson audio (public content, expensive to re-download).
 */
export async function clearUserCaches() {
  if (typeof caches === "undefined") return;
  const keep = (name: string) => name.includes("precache") || name.startsWith("tilchi-audio");
  await Promise.all((await caches.keys()).filter((k) => !keep(k)).map((k) => caches.delete(k)));
}
