import { ProgressView } from "@/components/progress/progress-view";
import { readSettings } from "@/lib/settings";
import { requireProfile } from "@/server/auth/session";

export default async function ProgressPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const { profile } = await requireProfile();
  return <ProgressView lang={lang} profileId={profile.id} goal={readSettings(profile.settings).dailyGoalMinutes} />;
}
