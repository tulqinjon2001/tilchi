"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { LEARN_LANGS } from "@/i18n/routing";
import { requireProfile } from "../auth/session";
import { enrollProfile } from "./enroll";

/** "Boshlash": enrol the current profile, then open the book page. */
export async function enrollAction(lang: string, slug: string): Promise<{ error?: string }> {
  if (!(LEARN_LANGS as readonly string[]).includes(lang)) return { error: "Til topilmadi" };
  const { profile } = await requireProfile();
  const r = await enrollProfile(profile.id, lang, slug);
  if (!r.ok) return { error: r.error };
  revalidatePath(`/${lang}/kitoblar/${slug}`);
  redirect(`/${lang}/kitoblar/${slug}`);
}
