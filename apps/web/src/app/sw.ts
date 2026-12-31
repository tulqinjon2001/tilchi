import { defaultCache } from "@serwist/next/worker";
import { CacheFirst, ExpirationPlugin, NetworkFirst, NetworkOnly, RangeRequestsPlugin, Serwist, type PrecacheEntry, type SerwistGlobalConfig } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

/** Lesson audio and word pronunciations: cache-first, with Range support (needed by Safari/iOS). */
const AUDIO_CACHE = "tilchi-audio-v1";
const audioRule = {
  matcher: ({ request, url }: { request: Request; url: URL }) =>
    request.destination === "audio" || /\.(mp3|m4a|ogg|opus|wav)$/i.test(url.pathname),
  handler: new CacheFirst({
    cacheName: AUDIO_CACHE,
    matchOptions: { ignoreVary: true },
    plugins: [
      // 0 = opaque (cross-origin CDN without CORS); such files play but can't serve Range requests.
      { cacheWillUpdate: async ({ response }) => (response.status === 200 || response.status === 0 ? response : null) },
      new RangeRequestsPlugin(),
      new ExpirationPlugin({ maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 90, purgeOnQuotaError: true }),
    ],
  }),
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  // Never cache auth or sync traffic: it is user-specific and must always hit the server.
  runtimeCaching: [
    { matcher: ({ url }) => url.pathname.startsWith("/api/auth") || url.pathname.startsWith("/api/sync") || url.pathname.startsWith("/api/speech") || url.pathname.startsWith("/api/ai"), handler: new NetworkOnly() },
    audioRule,
    // Study pages read their data from the device database (and the address), so a cached copy of
    // the page serves every lesson and review (see lib/offline/caches.ts: warmOfflinePages).
    {
      matcher: ({ request, url }) => request.mode === "navigate" && /^\/(en|ru)(\/(oqish|takrorlash|lugat|progress|mashq|grammatika(\/(fellar|kelishiklar))?))?\/?$/.test(url.pathname),
      handler: new NetworkFirst({ cacheName: "tilchi-pages", networkTimeoutSeconds: 5, matchOptions: { ignoreSearch: true, ignoreVary: true } }),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [{ url: "/offline.html", matcher: ({ request }) => request.destination === "document" }],
  },
});

serwist.addEventListeners();
