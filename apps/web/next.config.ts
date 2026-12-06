import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl({
  transpilePackages: ["@tilchi/db", "@tilchi/content-schema"],
  async redirects() {
    return [{ source: "/", destination: "/en", permanent: false }];
  },
});
