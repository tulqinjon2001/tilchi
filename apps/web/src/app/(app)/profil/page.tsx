import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DeleteData } from "@/components/profile/delete-data";
import { FeedbackForm } from "@/components/profile/feedback-form";
import { SettingsForm } from "@/components/profile/settings-form";
import { readSettings } from "@/lib/settings";
import { requireProfile } from "@/server/auth/session";
import { FEEDBACK_MAX } from "@/server/feedback";
import { ACCOUNT_CONFIRM } from "@/server/profile/delete";

export default async function ProfilePage() {
  const t = await getTranslations("settings");
  const { profile } = await requireProfile();
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-title font-black">{t("title")}</h1>
        <p className="text-fg-muted">{profile.name}</p>
      </header>
      <SettingsForm initial={readSettings(profile.settings)} />
      <FeedbackForm max={FEEDBACK_MAX} />
      <p>
        <Link href="/maxfiylik" className="font-bold text-primary underline">{t("privacy")}</Link>
      </p>
      <DeleteData profileName={profile.name} accountWord={ACCOUNT_CONFIRM} />
    </div>
  );
}
