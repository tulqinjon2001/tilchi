import { VocabList } from "@/components/vocab/vocab-list";
import { requireProfile } from "@/server/auth/session";

export default async function VocabPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const { profile } = await requireProfile();
  return <VocabList lang={lang} profileId={profile.id} />;
}
