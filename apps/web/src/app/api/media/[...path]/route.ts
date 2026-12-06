import { serveObject } from "@/server/storage/serve";

/** Public files (covers, lesson audio). Names are random UUIDs, so they are immutable and cacheable forever. */
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return serveObject(req, `public/${path.join("/")}`, { "cache-control": "public, max-age=31536000, immutable" });
}
export const HEAD = GET;
