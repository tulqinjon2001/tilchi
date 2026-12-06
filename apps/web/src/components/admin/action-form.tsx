"use client";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import type { FormState } from "@/server/admin/actions";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

/**
 * A form wired to a server action. It submits by hand instead of using the `action` prop:
 * React 19 resets uncontrolled forms after every action, even a failed one, which would wipe
 * everything an editor typed whenever validation fails.
 */
export function ActionForm({
  action, children, submit, confirm, variant = "primary", className = "space-y-3",
}: {
  action: Action; children?: ReactNode; submit: string; confirm?: string;
  variant?: "primary" | "danger" | "plain"; className?: string;
}) {
  const [state, setState] = useState<FormState>({});
  const [pending, startTransition] = useTransition();
  const btn = {
    primary: "bg-[#065e67] text-white",
    danger: "border border-red-300 text-red-700",
    plain: "border text-neutral-800",
  }[variant];

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (confirm && !window.confirm(confirm)) return;
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      setState(await action({}, fd)); // redirects are handled by Next and never return here
    });
  }

  return (
    <form onSubmit={onSubmit} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className={`rounded px-4 py-2 text-sm disabled:opacity-50 ${btn}`}>
          {pending ? "…" : submit}
        </button>
        {state.saved && <span role="status" className="text-sm text-green-700">Saqlandi</span>}
      </div>
      {state.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      {state.issues && (
        <ul className="list-disc space-y-1 pl-5 text-sm text-red-700">
          {state.issues.map((i, k) => <li key={k}>{i.message}</li>)}
        </ul>
      )}
    </form>
  );
}
