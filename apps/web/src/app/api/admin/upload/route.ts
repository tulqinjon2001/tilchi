import { NextResponse } from "next/server";
import { staffStatus } from "@/server/admin/guard";
import { KINDS, checkUpload, publicUrl, type UploadKind } from "@/server/storage/files";
import { getStorage } from "@/server/storage";

/**
 * multipart/form-data: kind=cover|audio|source|license, file=<file>.
 * Responds { value, url }: `value` is what to save in the form field (a public URL, or a private key),
 * `url` is where the editor can open it.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const kind = String(form?.get("kind") ?? "");
  const file = form?.get("file");
  if (!form || !(kind in KINDS) || !(file instanceof File)) return NextResponse.json({ error: "So‘rov noto‘g‘ri" }, { status: 400 });

  const rule = KINDS[kind as UploadKind];
  const auth = await staffStatus(rule.admin ? "admin" : "staff");
  if (!auth.ok) return NextResponse.json({ error: "Ruxsat yo‘q" }, { status: auth.status });
  if (file.size > rule.maxBytes) return NextResponse.json({ error: "Fayl juda katta" }, { status: 413 });

  const data = new Uint8Array(await file.arrayBuffer());
  const checked = checkUpload(kind, data);
  if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 422 });

  await getStorage().put(checked.key, data, checked.contentType);
  return NextResponse.json(
    rule.visibility === "public"
      ? { value: publicUrl(checked.key), url: publicUrl(checked.key) }
      : { value: checked.key, url: `/api/admin/files?key=${encodeURIComponent(checked.key)}` },
  );
}
