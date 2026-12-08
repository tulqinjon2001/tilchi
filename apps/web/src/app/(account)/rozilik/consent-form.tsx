"use client";
import Link from "next/link";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { clearUserCaches } from "@/lib/offline/caches";
import { acceptTermsAction } from "@/server/consent-actions";

export function ConsentForm() {
  const t = useTranslations("consent");
  const [agreed, setAgreed] = useState(false);
  return (
    <div className="space-y-4">
      <form action={acceptTermsAction} className="card space-y-4 p-5">
        <ul className="list-disc space-y-2 pl-5">
          <li>{t("stored")}</li>
          <li>{t("ai")}</li>
          <li>{t("delete")}</li>
        </ul>
        <p>
          <Link href="/maxfiylik" target="_blank" className="font-bold text-primary underline">{t("read")}</Link>
        </p>
        <label className="flex min-h-11 items-start gap-3 font-bold">
          <input type="checkbox" name="agree" value="yes" className="mt-1 size-5 shrink-0 accent-(--primary)" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          {t("agree")}
        </label>
        <Accept disabled={!agreed} label={t("accept")} />
      </form>
      <button type="button" className="w-full text-center text-sm font-semibold text-fg-muted underline"
        onClick={() => authClient.signOut().then(clearUserCaches).then(() => window.location.assign("/kirish"))}>
        {t("refuse")}
      </button>
    </div>
  );
}

function Accept({ disabled, label }: { disabled: boolean; label: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" className="btn btn-primary w-full" disabled={disabled || pending}>{label}</button>;
}
