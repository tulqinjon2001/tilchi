import { isValidKey } from "./files";
import { getStorage } from "./index";

/** "bytes=0-99", "bytes=100-", or invalid -> null. Suffix ranges ("-500") are resolved by the caller via size; unsupported here. */
export function parseRange(h: string | null): { start: number; end?: number } | "invalid" | null {
  if (!h) return null;
  const m = /^bytes=(\d+)-(\d*)$/.exec(h.trim());
  if (!m) return "invalid";
  const start = Number(m[1]), end = m[2] ? Number(m[2]) : undefined;
  if (end !== undefined && end < start) return "invalid";
  return { start, end };
}

/** Stream a stored object with Range support (audio seeking, Safari, offline caching). */
export async function serveObject(req: Request, key: string, extra: Record<string, string>): Promise<Response> {
  if (!isValidKey(key)) return new Response("Not found", { status: 404 });
  const range = parseRange(req.headers.get("range"));
  const obj = await getStorage().get(key, range && range !== "invalid" ? range : undefined);
  if (!obj) return new Response("Not found", { status: 404 });
  if (range && range !== "invalid" && range.start >= obj.size)
    return new Response(null, { status: 416, headers: { "content-range": `bytes */${obj.size}` } });
  const headers: Record<string, string> = {
    "content-type": obj.contentType,
    "accept-ranges": "bytes",
    "content-length": String(obj.end - obj.start + 1),
    "x-content-type-options": "nosniff",
    ...extra,
  };
  if (obj.partial) headers["content-range"] = `bytes ${obj.start}-${obj.end}/${obj.size}`;
  return new Response(req.method === "HEAD" ? null : obj.body, { status: obj.partial ? 206 : 200, headers });
}
