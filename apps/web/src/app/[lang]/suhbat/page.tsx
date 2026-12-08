import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Conversation } from "@/components/ai/conversation";
import { conversationBook } from "@/server/ai/conversation";
import { requireProfile } from "@/server/auth/session";

export default async function ConversationPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const { profile } = await requireProfile();
  if (await conversationBook(profile.id, lang)) return <Conversation lang={lang} profileId={profile.id} />;

  const t = await getTranslations("conversation");
  return (
    <div className="card mx-auto max-w-3xl space-y-3 p-5">
      <h1 className="text-title font-black">{t("title")}</h1>
      <p className="text-fg-muted">{t("needBook")}</p>
      <Link href={`/${lang}/kitoblar`} className="btn btn-primary">{t("chooseBook")}</Link>
    </div>
  );
}
