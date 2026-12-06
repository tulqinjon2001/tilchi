import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { KINDS, checkUpload, isValidKey, keyFromPublicUrl, newKey, publicUrl, sniff } from "./files";
import { localStorage } from "./local";
import { r2Storage } from "./r2";
import { parseRange } from "./serve";

const bytes = (head: number[] | string, len = 64) => {
  const b = new Uint8Array(len);
  const h = typeof head === "string" ? [...head].map((c) => c.charCodeAt(0)) : head;
  b.set(h);
  return b;
};
const PDF = bytes("%PDF-1.7");
const PNG = bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPG = bytes([0xff, 0xd8, 0xff, 0xe0]);
const MP3 = bytes("ID3");
const WEBP = (() => { const b = bytes("RIFF"); b.set([...("WEBP")].map((c) => c.charCodeAt(0)), 8); return b; })();
const WAV = (() => { const b = bytes("RIFF"); b.set([...("WAVE")].map((c) => c.charCodeAt(0)), 8); return b; })();
const M4A = (() => { const b = new Uint8Array(64); b.set([...("ftypM4A ")].map((c) => c.charCodeAt(0)), 4); return b; })();

describe("sniff / checkUpload", () => {
  it("recognises types from bytes", () => {
    expect([PDF, PNG, JPG, MP3, WEBP, WAV, M4A, bytes("OggS")].map(sniff)).toEqual(["pdf", "png", "jpg", "mp3", "webp", "wav", "m4a", "ogg"]);
    expect(sniff(bytes([0xff, 0xfb, 0x90]))).toBe("mp3"); // raw MPEG frame
    expect(sniff(bytes("MZ\u0090"))).toBeNull(); // an .exe
    expect(sniff(bytes("<?xml"))).toBeNull();
    expect(sniff(new Uint8Array(3))).toBeNull();
  });

  it("each kind accepts only its types and returns a random server-chosen key", () => {
    expect(checkUpload("cover", PNG)).toMatchObject({ ok: true, ext: "png", contentType: "image/png" });
    expect(checkUpload("audio", MP3)).toMatchObject({ ok: true, ext: "mp3" });
    expect(checkUpload("source", PDF)).toMatchObject({ ok: true });
    expect(checkUpload("license", JPG)).toMatchObject({ ok: true });
    expect(checkUpload("cover", PDF)).toMatchObject({ ok: false });
    expect(checkUpload("audio", PNG)).toMatchObject({ ok: false });
    expect(checkUpload("source", PNG)).toMatchObject({ ok: false });
    expect(checkUpload("bogus", PDF)).toMatchObject({ ok: false });
    expect(checkUpload("cover", new Uint8Array(0))).toMatchObject({ ok: false });
    const a = checkUpload("source", PDF), b = checkUpload("source", PDF);
    if (!a.ok || !b.ok) throw new Error();
    expect(a.key).not.toBe(b.key);
    expect(a.key.startsWith("private/source/")).toBe(true);
    expect(isValidKey(a.key)).toBe(true);
  });

  it("enforces the size limit", () => {
    const big = new Uint8Array(KINDS.cover.maxBytes + 1);
    big.set(PNG);
    expect(checkUpload("cover", big)).toMatchObject({ ok: false });
  });
});

describe("keys and urls", () => {
  it("rejects anything that is not a generated key", () => {
    for (const bad of ["../x", "public/../private/source/a.pdf", "public/audio/x.mp3", "private/source/00000000-0000-0000-0000-000000000000.exe",
      "/etc/passwd", "public/audio/00000000-0000-0000-0000-000000000000.mp3/../x", "public\\audio\\x"]) expect(isValidKey(bad)).toBe(false);
    expect(isValidKey(newKey("audio", "mp3"))).toBe(true);
  });
  it("public urls round-trip", () => {
    const k = newKey("cover", "png");
    expect(publicUrl(k)).toMatch(/^\/api\/media\/cover\//);
    expect(keyFromPublicUrl(publicUrl(k))).toBe(k);
    expect(keyFromPublicUrl("https://x/y.png")).toBeNull();
  });
});

describe("parseRange", () => {
  it("parses", () => {
    expect(parseRange(null)).toBeNull();
    expect(parseRange("bytes=0-99")).toEqual({ start: 0, end: 99 });
    expect(parseRange("bytes=100-")).toEqual({ start: 100, end: undefined });
    expect(parseRange("bytes=5-1")).toBe("invalid");
    expect(parseRange("bytes=-500")).toBe("invalid");
    expect(parseRange("nonsense")).toBe("invalid");
  });
});

describe("local storage", () => {
  let dir = "";
  afterAll(async () => { if (dir) await rm(dir, { recursive: true, force: true }); });
  const read = async (s: ReadableStream<Uint8Array>) => Buffer.concat(await Array.fromAsync(s as unknown as AsyncIterable<Uint8Array>));

  it("put / get / range / delete", async () => {
    dir = await mkdtemp(path.join(tmpdir(), "tilchi-store-"));
    const st = localStorage(dir);
    const key = newKey("audio", "mp3");
    const data = new Uint8Array(1000).map((_, i) => i % 251);
    data.set(MP3);
    await st.put(key, data, "audio/mpeg");

    const all = await st.get(key);
    expect(all).toMatchObject({ size: 1000, start: 0, end: 999, partial: false, contentType: "audio/mpeg" });
    expect((await read(all!.body)).length).toBe(1000);

    const part = await st.get(key, { start: 10, end: 19 });
    expect(part).toMatchObject({ start: 10, end: 19, partial: true });
    expect([...(await read(part!.body))]).toEqual([...data.subarray(10, 20)]);

    const open = await st.get(key, { start: 990 });
    expect(open).toMatchObject({ start: 990, end: 999 });

    expect(await st.get(newKey("audio", "mp3"))).toBeNull();
    await st.delete(key);
    expect(await st.get(key)).toBeNull();
    await st.delete(key); // idempotent
  });

  it("refuses keys that escape the root", async () => {
    const st = localStorage(dir || tmpdir());
    await expect(st.put("../../evil.pdf", PDF, "application/pdf")).rejects.toThrow();
    await expect(st.get("private/source/../../x")).rejects.toThrow();
    expect(await readdir(path.dirname(dir || tmpdir())).then((l) => l.includes("evil.pdf"))).toBe(false);
  });
});

describe("r2 storage", () => {
  const cfg = { accountId: "acc", accessKeyId: "AKID", secretAccessKey: "secret", bucket: "bkt" };
  it("signs requests to the bucket and maps ranges", async () => {
    const calls: Request[] = [];
    const fake = (async (r: Request) => {
      calls.push(r);
      if (r.method === "GET") return new Response("hello", { status: 206, headers: { "content-range": "bytes 0-4/50", "content-length": "5" } });
      return new Response(null, { status: 200 });
    }) as unknown as typeof fetch;
    const st = r2Storage(cfg, fake);
    const key = newKey("audio", "mp3");

    await st.put(key, MP3, "audio/mpeg");
    expect(calls[0]!.method).toBe("PUT");
    expect(calls[0]!.url).toBe(`https://acc.r2.cloudflarestorage.com/bkt/${key}`);
    expect(calls[0]!.headers.get("authorization")).toMatch(/^AWS4-HMAC-SHA256 Credential=AKID\/\d{8}\/auto\/s3\/aws4_request/);

    const got = await st.get(key, { start: 0, end: 4 });
    expect(calls[1]!.headers.get("range")).toBe("bytes=0-4");
    expect(got).toMatchObject({ size: 50, start: 0, end: 4, partial: true, contentType: "audio/mpeg" });

    await st.delete(key);
    expect(calls[2]!.method).toBe("DELETE");
    await expect(st.put("../x", MP3, "audio/mpeg")).rejects.toThrow();
  });

  it("maps 404 to null and surfaces other errors", async () => {
    const key = newKey("cover", "png");
    expect(await r2Storage(cfg, (async () => new Response("nope", { status: 404 })) as unknown as typeof fetch).get(key)).toBeNull();
    await expect(r2Storage(cfg, (async () => new Response("x", { status: 500 })) as unknown as typeof fetch).get(key)).rejects.toThrow();
  });
});
