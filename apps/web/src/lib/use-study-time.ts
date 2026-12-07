"use client";
import { useEffect } from "react";
import type { TilchiDb } from "@/lib/offline/db";
import { recordDaily } from "@/lib/offline/mutations";

const IDLE_MS = 2 * 60_000;

/** One study minute per minute the page is visible and the learner has done something recently. */
export function useStudyTime(db: TilchiDb, learnerId: string | null | undefined) {
  useEffect(() => {
    if (!learnerId) return;
    let touched = Date.now();
    const touch = () => { touched = Date.now(); };
    const events = ["pointerdown", "keydown", "scroll"] as const;
    for (const e of events) window.addEventListener(e, touch, { passive: true });
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - touched < IDLE_MS) void recordDaily(db, learnerId, 1);
    }, 60_000);
    return () => {
      clearInterval(timer);
      for (const e of events) window.removeEventListener(e, touch);
    };
  }, [db, learnerId]);
}
