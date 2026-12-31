import { notFound } from "next/navigation";
import { Drill } from "@/components/grammar/drill";
import { requireProfile } from "@/server/auth/session";

export default async function DrillPage({ params }: { params: Promise<{ lang: string }> }) {
  if ((await params).lang !== "ru") notFound();
  const { profile } = await requireProfile();
  return <Drill profileId={profile.id} />;
}
