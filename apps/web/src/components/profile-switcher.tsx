"use client";
import { useRef } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

export type ProfileLite = { id: string; name: string };

export function ProfileSwitcher({ profiles, currentId }: { profiles: ProfileLite[]; currentId: string }) {
  const t = useTranslations("shell");
  const ref = useRef<HTMLDetailsElement>(null);
  const current = profiles.find((p) => p.id === currentId);

  async function select(id: string) {
    if (id === currentId) return ref.current?.removeAttribute("open");
    const res = await fetch("/api/profiles/select", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profileId: id }),
    });
    if (res.ok) window.location.reload(); // new profile = new local database and sync loop
  }

  return (
    <details ref={ref} className="relative">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg border px-3 py-1.5 text-sm" aria-label={t("switchProfile")}>
        <span className="grid h-6 w-6 place-items-center rounded-full bg-[#065e67] text-xs text-white">
          {(current?.name ?? "?").slice(0, 1).toUpperCase()}
        </span>
        <span className="max-w-24 truncate">{current?.name}</span>
      </summary>
      <ul className="absolute right-0 z-20 mt-1 w-56 rounded-lg border bg-white p-1 shadow-lg lg:bottom-full lg:right-auto lg:left-0 lg:mb-1 lg:mt-0">
        {profiles.map((p) => (
          <li key={p.id}>
            <button
              onClick={() => select(p.id)}
              aria-current={p.id === currentId ? "true" : undefined}
              className={`w-full rounded px-3 py-2 text-left text-sm hover:bg-neutral-100 ${p.id === currentId ? "font-semibold" : ""}`}
            >
              {p.name}
            </button>
          </li>
        ))}
        <li className="border-t">
          <Link href="/profillar" className="block rounded px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-100">
            {t("manageProfiles")}
          </Link>
        </li>
      </ul>
    </details>
  );
}
