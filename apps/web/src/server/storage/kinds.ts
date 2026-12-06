/** Client-safe description of what may be uploaded (no Node imports: the upload field uses it too). */
export type UploadKind = "cover" | "audio" | "source" | "license";
export type Ext = "png" | "jpg" | "webp" | "mp3" | "m4a" | "ogg" | "wav" | "pdf";

export const KINDS: Record<UploadKind, { visibility: "public" | "private"; maxBytes: number; exts: Ext[]; admin: boolean; label: string }> = {
  cover: { visibility: "public", maxBytes: 5 * 1024 * 1024, exts: ["png", "jpg", "webp"], admin: false, label: "Muqova (PNG, JPG, WEBP, 5 MB gacha)" },
  audio: { visibility: "public", maxBytes: 25 * 1024 * 1024, exts: ["mp3", "m4a", "ogg", "wav"], admin: false, label: "Audio (MP3, M4A, OGG, WAV, 25 MB gacha)" },
  source: { visibility: "private", maxBytes: 80 * 1024 * 1024, exts: ["pdf"], admin: true, label: "Manba PDF (80 MB gacha)" },
  license: { visibility: "private", maxBytes: 20 * 1024 * 1024, exts: ["pdf", "png", "jpg"], admin: true, label: "Ruxsat hujjati (PDF, PNG, JPG, 20 MB gacha)" },
};

export const CONTENT_TYPE: Record<Ext, string> = {
  png: "image/png", jpg: "image/jpeg", webp: "image/webp",
  mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg", wav: "audio/wav", pdf: "application/pdf",
};

/** What the database stores for private files (a storage key, never a URL). */
export const PRIVATE_KEY = /^private\/(source|license)\/[0-9a-f-]{36}\.(png|jpg|pdf)$/;
/** Public media: our own /api/media path or an https link. */
export const PUBLIC_MEDIA = /^(\/api\/media\/[a-z]+\/[0-9a-f-]{36}\.[a-z0-9]{2,4}|https:\/\/\S+)$/;
