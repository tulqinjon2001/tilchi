import { HomeView } from "@/components/home/home-view";
import { readSettings } from "@/lib/settings";
import { requireProfile } from "@/server/auth/session";

export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const { profile } = await requireProfile();
  const { dailyGoalMinutes, newWordsPerDay } = readSettings(profile.settings);
  return <HomeView lang={lang} profileId={profile.id} name={profile.name} goal={dailyGoalMinutes} newPerDay={newWordsPerDay} />;
}
