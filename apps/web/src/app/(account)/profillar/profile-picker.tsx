"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { clearUserCaches } from "@/lib/offline/caches";
import { Avatar } from "@/components/avatar";
import { BrandLogo } from "@/components/brand";

type P = { id: string; name: string; avatar: string | null };

export function ProfilePicker({ initial }: { initial: P[] }) {
  const t = useTranslations("profiles");
  const [profiles, setProfiles] = useState(initial);
  const [adding, setAdding] = useState(initial.length === 0);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  async function select(id: string) {
    setError(null);
    setPending(id);
    const res = await fetch("/api/profiles/select", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profileId: id }),
    });
    if (res.ok) return window.location.assign("/en");
    setPending(null);
    setError(t("error"));
  }

  async function create() {
    setError(null);
    setPending("new");
    const res = await fetch("/api/profiles", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    setPending(null);
    if (res.status === 409) return setError(t("limit"));
    if (!res.ok) return setError(t("error"));
    const { profile } = (await res.json()) as { profile: P };
    setProfiles([...profiles, profile]);
    setName("");
    setAdding(false);
  }

  return (
    <div className="bg-app min-h-dvh">
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-6 pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <BrandLogo className="self-center" />

      <div className="mt-10 text-center">
        <h1 className="text-3xl font-black">{t("title")}</h1>
        <p className="mt-2 text-fg-muted">{profiles.length ? t("subtitle") : t("emptyHint")}</p>
      </div>

      <ul className="mt-8 flex flex-wrap justify-center gap-4">
        {profiles.map((p) => (
          <li key={p.id} className="w-[calc(50%-0.5rem)] sm:w-44">
            <button
              onClick={() => void select(p.id)}
              disabled={pending !== null}
              aria-label={t("profileOf", { name: p.name })}
              className="group card flex h-full min-h-40 w-full flex-col items-center justify-center gap-3 border-2 border-transparent p-4 transition hover:-translate-y-0.5 hover:border-brand-200 focus-visible:border-primary disabled:opacity-60"
            >
              <Avatar id={p.id} name={p.name} className="size-20 text-3xl transition group-hover:scale-105" />
              <span className="line-clamp-2 text-center text-lg font-extrabold break-words">{p.name}</span>
              {pending === p.id && <span className="sr-only">…</span>}
            </button>
          </li>
        ))}
        {!adding && (
          <li className="w-[calc(50%-0.5rem)] sm:w-44">
            <button
              onClick={() => setAdding(true)}
              className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed border-line-strong/50 p-4 text-fg-muted transition hover:border-primary hover:bg-primary-soft hover:text-primary"
            >
              <span className="grid size-20 place-items-center rounded-full bg-surface-sunken text-4xl font-light" aria-hidden="true">
                +
              </span>
              <span className="text-lg font-extrabold">{t("addProfile")}</span>
            </button>
          </li>
        )}
      </ul>

      {adding && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) void create();
          }}
          className="card mt-6 p-5"
        >
          <label htmlFor="profile-name" className="block text-sm font-bold">
            {t("nameLabel")}
          </label>
          <input
            id="profile-name"
            value={name}
            maxLength={40}
            autoFocus
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
            placeholder={t("namePlaceholder")}
            className="field mt-2"
          />
          <div className="mt-4 flex gap-3">
            {profiles.length > 0 && (
              <button type="button" onClick={() => setAdding(false)} className="btn btn-secondary flex-1">
                {t("cancel")}
              </button>
            )}
            <button type="submit" disabled={!name.trim() || pending !== null} className="btn btn-primary flex-1">
              {t("add")}
            </button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-control bg-danger-soft px-4 py-3 text-sm font-semibold text-danger-soft-fg">
          {error}
        </p>
      )}

      <button
        onClick={() => authClient.signOut().then(clearUserCaches).then(() => window.location.assign("/kirish"))}
        className="mt-auto self-center pt-10 text-sm font-bold text-fg-muted underline-offset-4 hover:text-fg hover:underline"
      >
        {t("signOut")}
      </button>
    </div>
    </div>
  );
}
