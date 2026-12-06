"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        void navigator.clipboard.writeText(code).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className="shrink-0 rounded-control bg-primary-soft px-3 py-2 text-center transition hover:bg-brand-100"
      aria-label={`Kodni nusxalash: ${code}`}
    >
      <span className="block font-mono text-xl font-black tracking-[0.2em] text-primary-soft-fg">{code}</span>
      <span className="block text-caption font-bold text-fg-muted">{copied ? "Nusxalandi" : "Nusxalash"}</span>
    </button>
  );
}
