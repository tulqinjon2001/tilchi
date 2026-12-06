import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@tilchi/db";
import { addLicense, deleteLicense, releaseFile, setEditionSource } from "@/server/admin/catalog-admin";
import { createNewVersion } from "@/server/admin/editions";
import { createWord } from "@/server/admin/structure";
import { getStorage } from "@/server/storage";
import { newKey } from "@/server/storage/files";
import { makeEdition } from "./fixtures-admin";

let dir = "";
beforeAll(async () => { dir = await mkdtemp(path.join(tmpdir(), "tilchi-files-")); process.env.STORAGE_DIR = dir; });
afterAll(async () => { await prisma.$disconnect(); if (dir) await rm(dir, { recursive: true, force: true }); });

const PDF = new Uint8Array(32).map((_, i) => (i < 5 ? "%PDF-".charCodeAt(i) : 0));
const put = async (kind: "source" | "license") => { const k = newKey(kind, "pdf"); await getStorage().put(k, PDF, "application/pdf"); return k; };
const exists = async (k: string) => !!(await getStorage().get(k));

describe("private files", () => {
  it("setEditionSource stores the key, replaces and releases the old file", async () => {
    const w = await makeEdition();
    const a = await put("source"), b = await put("source");
    expect((await setEditionSource(w.edition.id, a)).ok).toBe(true);
    expect((await prisma.bookEdition.findUniqueOrThrow({ where: { id: w.edition.id } })).sourceFileUrl).toBe(a);
    expect((await setEditionSource(w.edition.id, b)).ok).toBe(true);
    expect(await exists(a)).toBe(false);
    expect(await exists(b)).toBe(true);
    expect((await setEditionSource(w.edition.id, null)).ok).toBe(true);
    expect(await exists(b)).toBe(false);
  });

  it("rejects keys that are not source files, and locked editions", async () => {
    const w = await makeEdition();
    for (const bad of ["../../etc/passwd", "private/source/x.pdf", "/api/media/audio/00000000-0000-4000-8000-000000000000.mp3", await put("license")])
      expect(await setEditionSource(w.edition.id, bad)).toMatchObject({ ok: false });
    const live = await makeEdition({ status: "PUBLISHED" });
    expect(await setEditionSource(live.edition.id, await put("source"))).toMatchObject({ ok: false });
  });

  it("a file shared by two edition versions survives until the last reference goes", async () => {
    const w = await makeEdition({ status: "PUBLISHED" });
    const k = await put("source");
    await prisma.bookEdition.update({ where: { id: w.edition.id }, data: { sourceFileUrl: k } });
    const v = await createNewVersion(w.edition.id);
    if (!v.ok) throw new Error("setup");
    expect((await prisma.bookEdition.findUniqueOrThrow({ where: { id: v.editionId } })).sourceFileUrl).toBe(k); // cloned reference
    expect((await setEditionSource(v.editionId, null)).ok).toBe(true);
    expect(await exists(k)).toBe(true); // the published edition still uses it
    await prisma.bookEdition.update({ where: { id: w.edition.id }, data: { sourceFileUrl: null } });
    await releaseFile(k);
    expect(await exists(k)).toBe(false);
  });

  it("license documents must be license keys; deleting a license releases its file", async () => {
    const w = await makeEdition();
    const data = (documentUrl: string) => ({ holderId: w.publisher.id, scope: "matn", grantedAt: "2026-01-01", expiresAt: "2099-01-01", documentUrl });
    expect(await addLicense(w.edition.id, data(await put("source")))).toMatchObject({ ok: false }); // a source key is not a license
    expect(await addLicense(w.edition.id, data("https://evil.example/x.pdf"))).toMatchObject({ ok: false });
    const k = await put("license");
    const r = await addLicense(w.edition.id, data(k));
    if (!r.ok) throw new Error("setup");
    expect((await deleteLicense(r.data.id)).ok).toBe(true);
    expect(await exists(k)).toBe(false);
  });
});

describe("public media urls", () => {
  it("word audio accepts our media path or https, nothing else", async () => {
    const w = await makeEdition();
    const mk = (audioUrl: string) => createWord({ languageCode: w.code, lemma: "x" + Math.random(), pos: "noun", translation: "t", audioUrl });
    expect((await mk("/api/media/audio/00000000-0000-4000-8000-000000000000.mp3")).ok).toBe(true);
    expect((await mk("https://cdn.example.com/a.mp3")).ok).toBe(true);
    expect(await mk("javascript:alert(1)")).toMatchObject({ ok: false });
    expect(await mk("/etc/passwd")).toMatchObject({ ok: false });
    expect(await mk("http://insecure.example/a.mp3")).toMatchObject({ ok: false });
  });
});
