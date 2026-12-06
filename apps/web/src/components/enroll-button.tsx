"use client";
import { useState, useTransition } from "react";
import { enrollAction } from "@/server/catalog/actions";

export function EnrollButton({ lang, slug, label, pendingLabel }: { lang: string; slug: string; label: string; pendingLabel: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button type="button" disabled={pending} className="btn btn-primary w-full sm:w-auto" onClick={() => start(async () => { const r = await enrollAction(lang, slug); if (r?.error) setError(r.error); })}>
        {pending ? pendingLabel : label}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
