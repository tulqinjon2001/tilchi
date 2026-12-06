import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { CONTENT_TYPE, extOf, isValidKey } from "./files";
import type { ByteRange, StorageProvider, StoredObject } from "./types";

/** Development driver: files on local disk under STORAGE_DIR (default apps/web/.storage). */
export function localStorage(root = process.env.STORAGE_DIR || path.join(process.cwd(), ".storage")): StorageProvider {
  const file = (key: string) => {
    if (!isValidKey(key)) throw new Error("invalid storage key");
    return path.join(root, ...key.split("/"));
  };
  return {
    async put(key, data) {
      const f = file(key);
      await mkdir(path.dirname(f), { recursive: true });
      await writeFile(f, data);
    },
    async get(key, range?: ByteRange): Promise<StoredObject | null> {
      const f = file(key);
      const s = await stat(f).catch(() => null);
      if (!s?.isFile()) return null;
      const start = Math.min(range?.start ?? 0, Math.max(0, s.size - 1));
      const end = Math.min(range?.end ?? s.size - 1, s.size - 1);
      return {
        body: Readable.toWeb(createReadStream(f, { start, end })) as ReadableStream<Uint8Array>,
        contentType: CONTENT_TYPE[extOf(key)],
        size: s.size, start, end, partial: !!range,
      };
    },
    async delete(key) {
      await rm(file(key), { force: true });
    },
  };
}
