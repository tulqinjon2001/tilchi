import { redirect } from "next/navigation";
import { getSession } from "@/server/auth/session";
import { googleEnabled } from "@/server/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (await getSession()) redirect("/profillar");
  return <LoginForm googleEnabled={googleEnabled} />;
}
