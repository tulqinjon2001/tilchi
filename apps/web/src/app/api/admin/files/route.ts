import { staffStatus } from "@/server/admin/guard";
import { serveObject } from "@/server/storage/serve";

/** Private files (source PDF, license documents): admins only, never cached. */
export async function GET(req: Request) {
  const auth = await staffStatus("admin");
  if (!auth.ok) return new Response(auth.status === 401 ? "Unauthorized" : "Forbidden", { status: auth.status });
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!key.startsWith("private/")) return new Response("Not found", { status: 404 });
  return serveObject(req, key, { "cache-control": "private, no-store" });
}
