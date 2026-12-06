"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { clearUserCaches } from "@/lib/offline/caches";

type P = { id: string; name: string; avatar: string | null };

export function ProfilePicker({ initial }: { initial: P[] }) {
  const t = useTranslations("profiles");
  const [profiles, setProfiles] = useState(initial);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function select(id: string) {
    const res = await fetch("/api/profiles/select", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profileId: id }),
    });
    if (res.ok) window.location.assign("/en");
    else setError(t("error"));
  }

  async function create() {
    setError(null);
    const res = await fetch("/api/profiles", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res.status === 409) return setError(t("limit"));
    if (!res.ok) return setError(t("error"));
    const { profile } = (await res.json()) as { profile: P };
    setProfiles([...profiles, profile]);
    setName("");
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <ul className="space-y-2">
        {profiles.map((p) => (
          <li key={p.id}>
            <button onClick={() => select(p.id)} className="w-full rounded border p-3 text-left">{p.name}</button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder={t("namePlaceholder")} className="w-full rounded border p-2" />
        <button onClick={create} disabled={!name.trim()} className="rounded bg-black px-3 text-white disabled:opacity-50">{t("add")}</button>
      </div>
      <button onClick={() => authClient.signOut().then(clearUserCaches).then(() => window.location.assign("/kirish"))} className="text-sm underline">
        {t("signOut")}
      </button>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
