import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { icons } from "@/components/icons";
import { DeleteData } from "@/components/profile/delete-data";
import { FeedbackForm } from "@/components/profile/feedback-form";
import { MotionSwitch } from "@/components/profile/motion-switch";
import { SettingsForm } from "@/components/profile/settings-form";
import { readSettings } from "@/lib/settings";
import { currentLang } from "@/server/app-context";
import { requireProfile } from "@/server/auth/session";
import { FEEDBACK_MAX } from "@/server/feedback";
import { ACCOUNT_CONFIRM } from "@/server/profile/delete";

export default async function ProfilePage() {
  const t = await getTranslations("settings");
  const { profile } = await requireProfile();
  const lang = await currentLang(profile.id);
  return (
    <div className="space-y-5">
      <header>
        <Link href={`/${lang}/progress`} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"><icons.arrowLeft width={18} height={18} />{t("back")}</Link>
        <h1 className="text-title font-black">{t("title")}</h1>
        <p className="text-fg-muted">{profile.name}</p>
      </header>
      <SettingsForm initial={readSettings(profile.settings)} />
      <MotionSwitch />
      <FeedbackForm max={FEEDBACK_MAX} />
      <p>
        <Link href="/maxfiylik" className="font-bold text-primary underline">{t("privacy")}</Link>
      </p>
      <DeleteData profileName={profile.name} accountWord={ACCOUNT_CONFIRM} />
    </div>
  );
}
