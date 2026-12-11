"use client";
import { useRef } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Avatar } from "./avatar";

export type ProfileLite = { id: string; name: string };

export function ProfileSwitcher({
  profiles, currentId, compact = false,
}: { profiles: ProfileLite[]; currentId: string; compact?: boolean }) {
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
      <summary
        className={`flex min-h-11 cursor-pointer list-none items-center gap-2.5 rounded-button transition-colors hover:bg-surface-sunken [&::-webkit-details-marker]:hidden ${
          compact ? "p-1" : "w-full px-2 py-2"
        }`}
        aria-label={t("switchProfile")}
      >
        {compact && <Avatar id={currentId} name={current?.name ?? "?"} />}
        {!compact && (
          <>
            <span className="min-w-0 flex-1 truncate text-left font-extrabold">{current?.name}</span>
            <svg viewBox="0 0 20 20" className="size-4 text-fg-subtle" fill="currentColor" aria-hidden="true">
              <path d="M10 4l4 4H6l4-4zm0 12l-4-4h8l-4 4z" />
            </svg>
          </>
        )}
      </summary>
      <ul className="absolute right-0 z-20 mt-2 w-64 rounded-card border border-line bg-surface p-1.5 shadow-card lg:right-auto lg:bottom-full lg:left-0 lg:mt-0 lg:mb-2">
        {profiles.map((p) => (
          <li key={p.id}>
            <button
              onClick={() => select(p.id)}
              aria-current={p.id === currentId ? "true" : undefined}
              className={`flex min-h-11 w-full items-center gap-3 rounded-control px-2.5 text-left hover:bg-surface-sunken ${
                p.id === currentId ? "bg-primary-soft font-extrabold text-primary-soft-fg" : "font-semibold"
              }`}
            >
              <Avatar id={p.id} name={p.name} className="size-8 text-sm" />
              <span className="truncate">{p.name}</span>
            </button>
          </li>
        ))}
        <li className="mt-1 border-t border-line pt-1">
          <Link
            href="/profillar"
            className="flex min-h-11 items-center rounded-control px-2.5 text-sm font-bold text-fg-muted hover:bg-surface-sunken hover:text-fg"
          >
            {t("manageProfiles")}
          </Link>
        </li>
      </ul>
    </details>
  );
}
