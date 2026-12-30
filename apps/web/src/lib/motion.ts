"use client";
import { useSyncExternalStore } from "react";

/** The learner's own switch, kept on this device. The system setting always wins. */
const KEY = "tilchi:calm";
const listeners = new Set<() => void>();
const saved = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };

export const isCalm = () => typeof window !== "undefined" && (saved() || matchMedia("(prefers-reduced-motion: reduce)").matches);

export function setCalm(calm: boolean) {
  try { localStorage.setItem(KEY, calm ? "1" : "0"); } catch { /* private mode: lasts until the page closes */ }
  applyCalm();
  listeners.forEach((l) => l());
}

const applyCalm = () => document.getElementById("app")?.classList.toggle("calm", saved());

/** Runs inside the shell's root element before anything is painted, so nothing moves first and stops later. */
export const CALM_SCRIPT = `try{if(localStorage.getItem("${KEY}")==="1")document.getElementById("app").classList.add("calm")}catch(e){}`;

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** Whether this device's switch turns motion off. */
export const useCalmChoice = () => useSyncExternalStore(subscribe, saved, () => false);

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
