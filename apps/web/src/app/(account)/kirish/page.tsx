import { redirect } from "next/navigation";
import { getSession } from "@/server/auth/session";
import { googleEnabled } from "@/server/auth";
import { AuthFlow } from "./auth-flow";

export default async function LoginPage() {
  if (await getSession()) redirect("/profillar");
  return <AuthFlow googleEnabled={googleEnabled} />;
}
