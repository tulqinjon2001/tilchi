import { ReviewSession } from "@/components/review/review-session";
import { requireProfile } from "@/server/auth/session";

export default async function ReviewPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const { profile } = await requireProfile();
  const settings = (profile.settings ?? {}) as { newWordsPerDay?: number; autoPronounce?: boolean };
  return (
    <ReviewSession lang={lang} profileId={profile.id}
      newPerDay={settings.newWordsPerDay ?? 10} autoPronounce={settings.autoPronounce ?? true} />
  );
}
