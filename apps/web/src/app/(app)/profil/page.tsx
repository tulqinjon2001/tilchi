import { getTranslations } from "next-intl/server";
import { DeleteData } from "@/components/profile/delete-data";
import { SettingsForm } from "@/components/profile/settings-form";
import { readSettings } from "@/lib/settings";
import { requireProfile } from "@/server/auth/session";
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
      <DeleteData profileName={profile.name} accountWord={ACCOUNT_CONFIRM} />
    </div>
  );
}
