import type { ReactNode } from "react";

export const inputCls = "w-full rounded border px-3 py-2 text-sm disabled:bg-neutral-100";

export function Field({
  label, name, defaultValue, type = "text", required, hint, rows, disabled, placeholder,
}: {
  label: string; name: string; defaultValue?: string | number | null; type?: string; required?: boolean;
  hint?: string; rows?: number; disabled?: boolean; placeholder?: string;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}{required && <span className="text-red-600"> *</span>}</span>
      {rows ? (
        <textarea name={name} defaultValue={defaultValue ?? ""} rows={rows} required={required} disabled={disabled} placeholder={placeholder} className={inputCls} />
      ) : (
        <input name={name} type={type} defaultValue={defaultValue ?? ""} required={required} disabled={disabled} placeholder={placeholder} className={inputCls} />
      )}
      {hint && <span className="block text-xs text-neutral-500">{hint}</span>}
    </label>
  );
}

export function SelectField({
  label, name, options, defaultValue, required, disabled,
}: {
  label: string; name: string; options: { value: string; label: string }[]; defaultValue?: string; required?: boolean; disabled?: boolean;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}{required && <span className="text-red-600"> *</span>}</span>
      <select name={name} defaultValue={defaultValue ?? ""} required={required} disabled={disabled} className={inputCls}>
        {!required && <option value="">—</option>}
        {required && !defaultValue && <option value="" disabled>Tanlang…</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function Check({ label, name, defaultChecked }: { label: string; name: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} value="true" defaultChecked={defaultChecked} /> {label}
    </label>
  );
}

export function Section({ title, children, hint }: { title: string; children: ReactNode; hint?: string }) {
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {hint && <p className="text-sm text-neutral-500">{hint}</p>}
      {children}
    </section>
  );
}

const BADGE: Record<string, string> = {
  DRAFT: "bg-neutral-100 text-neutral-700",
  REVIEW: "bg-amber-100 text-amber-800",
  PUBLISHED: "bg-green-100 text-green-800",
  ARCHIVED: "bg-neutral-200 text-neutral-500",
};
const LABEL: Record<string, string> = { DRAFT: "Qoralama", REVIEW: "Tekshiruvda", PUBLISHED: "Nashr qilingan", ARCHIVED: "Arxivda" };
export function StatusBadge({ status }: { status: string }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs ${BADGE[status] ?? ""}`}>{LABEL[status] ?? status}</span>;
}

export const LEVELS = ["A0", "A1", "A2", "B1", "B2", "C1"].map((v) => ({ value: v, label: v }));
export const dateValue = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "");
