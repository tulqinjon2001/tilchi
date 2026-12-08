"use server";
import { revalidatePath } from "next/cache";
import { requireProfile, requireSession } from "../auth/session";
import { sendFeedback } from "../feedback";
import { deleteAccount, deleteProfile } from "./delete";
import { saveSettings } from "./settings";

export async function saveSettingsAction(raw: unknown): Promise<{ ok: boolean }> {
  const { profile } = await requireProfile();
  const r = await saveSettings(profile.id, raw);
  if (r.ok) revalidatePath("/", "layout");
  return { ok: r.ok };
}

type Deleted = { ok: true; profileIds: string[] } | { ok: false; error: string };

export async function deleteProfileAction(typedName: string): Promise<Deleted> {
  const { session, profile } = await requireProfile();
  const r = await deleteProfile(session.user.id, profile.id, String(typedName));
  return r.ok ? { ok: true, profileIds: [profile.id] } : { ok: false, error: r.error };
}

export async function deleteAccountAction(typed: string): Promise<Deleted> {
  const session = await requireSession();
  const r = await deleteAccount(session.user.id, String(typed));
  return r.ok ? { ok: true, profileIds: r.data.profileIds } : { ok: false, error: r.error };
}

export async function sendFeedbackAction(message: string): Promise<"sent" | "invalid" | "limit"> {
  const { session } = await requireProfile();
  return sendFeedback(session.user.id, message);
}
