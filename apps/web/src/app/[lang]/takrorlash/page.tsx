import { ReviewSession } from "@/components/review/review-session";
import { readSettings } from "@/lib/settings";
import { requireProfile } from "@/server/auth/session";

export default async function ReviewPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const { profile } = await requireProfile();
  const { newWordsPerDay, autoPronounce } = readSettings(profile.settings);
  return <ReviewSession lang={lang} profileId={profile.id} newPerDay={newWordsPerDay} autoPronounce={autoPronounce} />;
}
