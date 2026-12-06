"use client";
import { useRef, useState } from "react";
import { KINDS, type UploadKind } from "@/server/storage/kinds";

/** Where the editor opens a stored value: public values are URLs already, private ones are keys served to admins only. */
const openUrl = (v: string) => (v.startsWith("private/") ? `/api/admin/files?key=${encodeURIComponent(v)}` : v);
const fileName = (v: string) => v.split("/").pop() ?? v;

/** File picker that uploads immediately and reports the value to store. Controlled; see UploadField for forms. */
export function UploadControl({ kind, value, onChange, disabled }: { kind: UploadKind; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rule = KINDS[kind];

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true); setError(null);
    try {
      const fd = new FormData();
      fd.set("kind", kind);
      fd.set("file", file);
      const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const j = (await r.json().catch(() => ({}))) as { value?: string; error?: string };
      if (!r.ok || !j.value) setError(j.error ?? "Yuklab bo‘lmadi");
      else onChange(j.value);
    } catch { setError("Tarmoq xatosi, qayta urinib ko‘ring"); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }

  const accept = rule.exts.map((e) => "." + e).join(",");
  return (
    <div className="space-y-2">
      {value && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {kind === "cover" && /* eslint-disable-next-line @next/next/no-img-element */ <img src={value} alt="" className="h-16 w-12 rounded border object-cover" />}
          {kind === "audio" && <audio controls src={value} className="h-8" />}
          <a href={openUrl(value)} target="_blank" rel="noreferrer" className="underline">{kind === "audio" || kind === "cover" ? "Ochish" : fileName(value)}</a>
          {!disabled && <button type="button" onClick={() => onChange("")} className="text-red-700 underline">Olib tashlash</button>}
        </div>
      )}
      {!disabled && (
        <div className="flex flex-wrap items-center gap-3">
          <input ref={input} type="file" accept={accept} disabled={busy} onChange={(e) => pick(e.target.files?.[0])} className="text-sm" />
          {busy && <span className="text-xs text-neutral-500">Yuklanmoqda…</span>}
        </div>
      )}
      <p className="text-xs text-neutral-500">{rule.label}</p>
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

/** Form field: a hidden input carries the stored value on submit. */
export function UploadField({ label, name, kind, defaultValue, disabled, required }: { label: string; name: string; kind: UploadKind; defaultValue?: string | null; disabled?: boolean; required?: boolean }) {
  const [value, setValue] = useState(defaultValue ?? "");
  return (
    <div className="space-y-1">
      <span className="text-sm font-medium">{label}{required && <span className="text-red-600"> *</span>}</span>
      <input type="hidden" name={name} value={value} />
      <UploadControl kind={kind} value={value} onChange={setValue} disabled={disabled} />
    </div>
  );
}
