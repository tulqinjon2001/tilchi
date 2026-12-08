import { PlacementTest } from "@/components/placement/placement-test";
import { requireProfile } from "@/server/auth/session";

export default async function PlacementPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const { profile } = await requireProfile();
  return <PlacementTest lang={lang} profileId={profile.id} />;
}
