"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { PAGE_CACHE } from "@/lib/offline/caches";
import { getDb } from "@/lib/offline/db";
import { deleteAccountAction, deleteProfileAction } from "@/server/profile/actions";

/** Remove the copies on this device too, then leave the page (it belongs to the deleted data). */
async function wipeDevice(profileIds: string[], next: string) {
  await Promise.allSettled(profileIds.map((id) => getDb(id).delete()));
  if (typeof caches !== "undefined") await caches.delete(PAGE_CACHE);
  window.location.assign(next);
}

function Confirm({ title, warning, expected, action, next }: {
  title: string; warning: string; expected: string;
  action: typeof deleteProfileAction; next: string;
}) {
  const t = useTranslations("danger");
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit() {
    start(async () => {
      const r = await action(typed).catch(() => ({ ok: false as const, error: "failed" }));
      if (r.ok) await wipeDevice(r.profileIds, next);
      else setError(r.error === "staff" ? t("staff") : t("failed"));
    });
  }

  return (
    <details className="rounded-card border-2 border-line p-4">
      <summary className="cursor-pointer font-extrabold text-danger">{title}</summary>
      <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <p className="text-sm">{warning}</p>
        <label className="block space-y-1 text-sm font-semibold">
          {t("type", { word: expected })}
          <input className="field" value={typed} autoComplete="off" onChange={(e) => { setTyped(e.target.value); setError(null); }} />
        </label>
        {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
        <button type="submit" className="btn btn-secondary text-danger" disabled={pending || typed.trim() !== expected}>{title}</button>
      </form>
    </details>
  );
}

export function AccountDelete({ accountWord }: { accountWord: string }) {
  const t = useTranslations("danger");
  return <Confirm title={t("account")} warning={t("accountWarning")} expected={accountWord} action={deleteAccountAction} next="/kirish" />;
}

export function DeleteData({ profileName, accountWord }: { profileName: string; accountWord: string }) {
  const t = useTranslations("danger");
  return (
    <section aria-labelledby="danger" className="card space-y-3 p-5">
      <h2 id="danger" className="text-xl font-extrabold">{t("title")}</h2>
      <Confirm title={t("profile")} warning={t("profileWarning", { name: profileName })} expected={profileName}
        action={deleteProfileAction} next="/profillar" />
      <AccountDelete accountWord={accountWord} />
    </section>
  );
}
