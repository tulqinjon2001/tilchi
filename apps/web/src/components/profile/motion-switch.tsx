"use client";
import { useTranslations } from "next-intl";
import { setCalm, useCalmChoice } from "@/lib/motion";

/** Kept on this device, so it needs no saving. */
export function MotionSwitch() {
  const t = useTranslations("settings");
  const calm = useCalmChoice();
  return (
    <label className="card flex cursor-pointer items-center gap-4 p-5">
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{t("motion")}</span>
        <span className="block text-sm text-fg-muted">{t("motionHint")}</span>
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={!calm} onChange={(e) => setCalm(!e.target.checked)} />
      <span aria-hidden="true" className="flex h-8 w-14 shrink-0 rounded-full bg-line-strong p-1 transition-colors peer-checked:bg-primary peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-checked:*:translate-x-6">
        <span className="size-6 rounded-full bg-white transition-transform duration-300 ease-spring" />
      </span>
    </label>
  );
}
