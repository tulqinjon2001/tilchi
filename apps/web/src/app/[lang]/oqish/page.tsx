import { Reader } from "@/components/player/reader";
import { requireProfile } from "@/server/auth/session";

export default async function ReaderPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const { profile } = await requireProfile();
  return <Reader lang={lang} profileId={profile.id} />;
}
