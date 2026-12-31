import createNextIntlPlugin from "next-intl/plugin";
import withSerwistInit from "@serwist/next";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  // The service worker only runs in production builds; dev stays predictable.
  disable: process.env.NODE_ENV === "development",
  // The default reloads the page when the connection returns, which would throw away a half-answered
  // quiz. Sync already resumes by itself (see lib/offline/sync.ts).
  reloadOnOnline: false,
  // Plain static files: the offline screen must not depend on Next hydrating under a different URL.
  additionalPrecacheEntries: ["/offline.html", "/icons/favicon-32.png", "/icons/apple-touch-icon.png", "/icons/tilchi-ilova-belgisi-192.png", "/icons/tilchi-ilova-belgisi-512.png", "/icons/tilchi-ilova-belgisi.svg"].map((url) => ({
    url,
    revision: process.env.npm_package_version ?? "1",
  })),
});

export default withSerwist(
  withNextIntl({
    transpilePackages: ["@tilchi/db", "@tilchi/content-schema", "@tilchi/lang-en", "@tilchi/lang-ru"],
    // Prisma loads its query engine at runtime, so Next does not trace the file into the server bundle by itself.
    outputFileTracingIncludes: { "/**": ["../../node_modules/.pnpm/@prisma+client*/node_modules/.prisma/client/*.node"] },
    // The floating "N" button of `next dev` covers the profile switcher. Errors still show as before.
    devIndicators: false,
    async redirects() {
      return [{ source: "/", destination: "/en", permanent: false }];
    },
    async headers() {
      return [
        // The worker must never be served stale, or users get stuck on an old version.
        { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      ];
    },
  }),
);
