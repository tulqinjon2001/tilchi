"use server";
import { redirect } from "next/navigation";
import { requireSession } from "./auth/session";
import { giveConsent } from "./consent";

export async function acceptTermsAction(fd: FormData): Promise<void> {
  const session = await requireSession();
  if (fd.get("agree") !== "yes") redirect("/rozilik");
  await giveConsent(session.user.id);
  redirect("/profillar");
}
