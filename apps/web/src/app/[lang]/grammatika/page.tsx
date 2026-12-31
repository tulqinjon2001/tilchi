import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NOUNS } from "@tilchi/lang-ru/cases";
import { VERBS } from "@tilchi/lang-ru/verbs";
import { LinkRow } from "@/components/link-row";

export default async function GrammarPage({ params }: { params: Promise<{ lang: string }> }) {
  if ((await params).lang !== "ru") notFound();
  const t = await getTranslations("grammar");
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-title font-black">{t("title")}</h1>
        <p className="text-fg-muted">{t("subtitle")}</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        <LinkRow i={1} href="/ru/grammatika/fellar" icon="clock" title={t("verbs")} hint={t("verbsHint", { n: VERBS.length })} />
        <LinkRow i={2} href="/ru/grammatika/kelishiklar" icon="list" title={t("cases")} hint={t("casesHint", { n: NOUNS.length })} />
      </div>
    </div>
  );
}
