"use server";
import { revalidatePath } from "next/cache";
import { requireProfile } from "../auth/session";
import { saveSettings } from "./settings";

export async function saveSettingsAction(raw: unknown): Promise<{ ok: boolean }> {
  const { profile } = await requireProfile();
  const r = await saveSettings(profile.id, raw);
  if (r.ok) revalidatePath("/", "layout");
  return { ok: r.ok };
}
