import { AwsClient } from "aws4fetch";
import { CONTENT_TYPE, extOf, isValidKey } from "./files";
import type { ByteRange, StorageProvider, StoredObject } from "./types";

export type R2Config = { accountId: string; accessKeyId: string; secretAccessKey: string; bucket: string };

/** Cloudflare R2 through its S3-compatible API. The bucket stays private; files are streamed through our routes. */
export function r2Storage(cfg: R2Config, fetchImpl: typeof fetch = fetch): StorageProvider {
  const aws = new AwsClient({ accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey, service: "s3", region: "auto" });
  const url = (key: string) => {
    if (!isValidKey(key)) throw new Error("invalid storage key");
    return `https://${cfg.accountId}.r2.cloudflarestorage.com/${cfg.bucket}/${key}`;
  };
  const send = async (u: string, init: RequestInit) => fetchImpl(await aws.sign(u, init));

  return {
    async put(key, data, contentType) {
      const r = await send(url(key), { method: "PUT", body: data as BodyInit, headers: { "content-type": contentType } });
      if (!r.ok) throw new Error(`R2 put failed: ${r.status}`);
    },
    async get(key, range?: ByteRange): Promise<StoredObject | null> {
      const headers: Record<string, string> = {};
      if (range) headers.range = `bytes=${range.start}-${range.end ?? ""}`;
      const r = await send(url(key), { method: "GET", headers });
      if (r.status === 404) return null;
      if (!r.ok || !r.body) throw new Error(`R2 get failed: ${r.status}`);
      const cr = /bytes (\d+)-(\d+)\/(\d+)/.exec(r.headers.get("content-range") ?? "");
      const len = Number(r.headers.get("content-length") ?? 0);
      const size = cr ? Number(cr[3]) : len;
      return {
        body: r.body, contentType: CONTENT_TYPE[extOf(key)], size,
        start: cr ? Number(cr[1]) : 0, end: cr ? Number(cr[2]) : size - 1, partial: r.status === 206,
      };
    },
    async delete(key) {
      const r = await send(url(key), { method: "DELETE" });
      if (!r.ok && r.status !== 404) throw new Error(`R2 delete failed: ${r.status}`);
    },
  };
}
