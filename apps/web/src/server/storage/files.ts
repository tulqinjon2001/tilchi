import { randomUUID } from "node:crypto";

import { CONTENT_TYPE, KINDS, type Ext, type UploadKind } from "./kinds";
export { CONTENT_TYPE, KINDS, type UploadKind };

/**
 * The file type is decided from the file's own bytes, never from its name or the browser-supplied
 * MIME type, and the stored name is a random UUID (the original name is discarded), so an upload
 * cannot masquerade as something else or choose where it lands.
 */

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

/** File type from magic bytes, or null when unrecognised. */
export function sniff(b: Uint8Array): Ext | null {
  if (b.length < 12) return null;
  if (ascii(b, 0, 5) === "%PDF-") return "pdf";
  if (b[0] === 0x89 && ascii(b, 1, 4) === "PNG") return "png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return "webp";
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WAVE") return "wav";
  if (ascii(b, 0, 4) === "OggS") return "ogg";
  if (ascii(b, 4, 8) === "ftyp") return "m4a";
  if (ascii(b, 0, 3) === "ID3" || (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0)) return "mp3";
  return null;
}

export type Checked = { ok: true; ext: Ext; key: string; contentType: string } | { ok: false; error: string };

export function checkUpload(kind: string, data: Uint8Array): Checked {
  const rule = KINDS[kind as UploadKind];
  if (!rule) return { ok: false, error: "Noma’lum fayl turi" };
  if (data.length === 0) return { ok: false, error: "Fayl bo‘sh" };
  if (data.length > rule.maxBytes) return { ok: false, error: `Fayl juda katta (${Math.round(rule.maxBytes / 1048576)} MB gacha)` };
  const ext = sniff(data);
  if (!ext || !rule.exts.includes(ext)) return { ok: false, error: `Fayl turi mos emas. Ruxsat: ${rule.exts.join(", ").toUpperCase()}` };
  return { ok: true, ext, key: newKey(kind as UploadKind, ext), contentType: CONTENT_TYPE[ext] };
}

export const newKey = (kind: UploadKind, ext: Ext, id = randomUUID()) => `${KINDS[kind].visibility}/${kind}/${id}.${ext}`;

const KEY = /^(public|private)\/(cover|audio|source|license)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp|mp3|m4a|ogg|wav|pdf)$/;
/** Only keys we generated are ever looked up: blocks path traversal and arbitrary reads. */
export const isValidKey = (key: string) => KEY.test(key);
export const extOf = (key: string) => key.slice(key.lastIndexOf(".") + 1) as Ext;

/** Public files are served by /api/media/…; this is the URL stored in content. */
export const publicUrl = (key: string) => `/api/media/${key.replace(/^public\//, "")}`;
export const keyFromPublicUrl = (url: string) => (url.startsWith("/api/media/") ? `public/${url.slice("/api/media/".length)}` : null);

