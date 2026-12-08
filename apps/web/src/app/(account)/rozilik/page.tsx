import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AccountDelete } from "@/components/profile/delete-data";
import { requireSession } from "@/server/auth/session";
import { hasConsent } from "@/server/consent";
import { ACCOUNT_CONFIRM } from "@/server/profile/delete";
import { ConsentForm } from "./consent-form";

export default async function ConsentPage() {
  const session = await requireSession();
  if (await hasConsent(session.user.id)) redirect("/profillar");
  const t = await getTranslations("consent");
  return (
    <div className="mx-auto w-full max-w-lg space-y-4 px-4 py-8">
      <header>
        <h1 className="text-title font-black">{t("title")}</h1>
        <p className="text-fg-muted">{t("subtitle")}</p>
      </header>
      <ConsentForm />
      {/* Whoever does not agree can still remove what is already there. */}
      <AccountDelete accountWord={ACCOUNT_CONFIRM} />
    </div>
  );
}
