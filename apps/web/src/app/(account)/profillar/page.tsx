import { prisma } from "@tilchi/db";
import { requireSession } from "@/server/auth/session";
import { ProfilePicker } from "./profile-picker";

export default async function ProfilesPage() {
  const session = await requireSession();
  const profiles = await prisma.profile.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, avatar: true },
  });
  return <ProfilePicker initial={profiles} />;
}
