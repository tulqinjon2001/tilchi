import "fake-indexeddb/auto";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@tilchi/db";
import { collectAudio, type EditionContent } from "@/lib/content-types";
import { TilchiDb } from "@/lib/offline/db";
import { DownloadError, downloadEdition, readDownload, removeDownload, updateAvailable } from "@/lib/offline/download";
import { changeEditionStatus } from "@/server/admin/editions";
import { canReadEdition, loadEditionContent } from "@/server/catalog/content";
import { enrollProfile } from "@/server/catalog/enroll";
import { makeEdition } from "./fixtures-admin";

afterAll(async () => { await prisma.$disconnect(); });

let n = 0;
async function setup(audio: string[] = []) {
  const w = await makeEdition({ lessons: 2 });
  const l1 = w.lessonIds[0]!;
  // quiz with answer keys + a dictation item + a word with audio
  await prisma.lessonStep.updateMany({ where: { lessonId: l1, type: "quiz" }, data: { payload: { items: [
    { kind: "choice", prompt: "SECRET-Q", options: ["a", "b"], answer: [1] },
    { kind: "dictation", audioUrl: audio[0] ?? "/api/media/audio/00000000-0000-4000-8000-0000000000d1.mp3", answers: ["SECRET-ANSWER"] },
  ] } } });
  const word = await prisma.word.create({ data: { languageCode: w.code, lemma: "cat", pos: "noun", translation: "mushuk", audioUrl: audio[1] ?? "/api/media/audio/00000000-0000-4000-8000-0000000000d2.mp3" } });
  await prisma.lessonWord.create({ data: { lessonId: l1, wordId: word.id } });
  await prisma.aiEvalCase.updateMany({ where: { lessonId: l1 }, data: { lastRunAt: new Date(Date.now() + 5000) } });
  await changeEditionStatus(w.edition.id, "REVIEW", "ADMIN");
  expect((await changeEditionStatus(w.edition.id, "PUBLISHED", "ADMIN")).ok).toBe(true);
  const user = await prisma.user.create({ data: { name: "T", email: `off-${Date.now()}-${++n}@x.test` } });
  const profile = await prisma.profile.create({ data: { userId: user.id, name: "P", settings: {} } });
  return { w, profile };
}

describe("edition content (server)", () => {
  it("contains public payloads only: no answer keys, guides, licenses or sources", async () => {
    const { w } = await setup();
    const c = (await loadEditionContent(w.edition.id))!;
    const text = JSON.stringify(c);
    for (const secret of ["SECRET-ANSWER", "answerKeys", "answers", "expected", "documentUrl", "sourceFileUrl", "private/", "grammarNotes"]) expect(text, secret).not.toContain(secret);
    expect(text).toContain("SECRET-Q"); // the question itself is public
    const quiz = c.lessons[0]!.steps.find((s) => s.type === "quiz")!.payload as { items: { kind: string; multi?: boolean; answer?: unknown }[] };
    expect(quiz.items[0]).toMatchObject({ kind: "choice", multi: false });
    expect(quiz.items[0]).not.toHaveProperty("answer");
    expect(c.words).toHaveLength(1);
    expect(c.lessons.map((l) => l.order)).toEqual([1, 2]);
  });

  it("excludes unpublished lessons and unpublished editions; etag changes when content does", async () => {
    const { w } = await setup();
    const a = (await loadEditionContent(w.edition.id))!;
    await prisma.lesson.update({ where: { id: w.lessonIds[1]! }, data: { status: "DRAFT" } });
    const b = (await loadEditionContent(w.edition.id))!;
    expect(b.lessons).toHaveLength(1);
    expect(b.etag).not.toBe(a.etag);
    expect((await loadEditionContent(w.edition.id))!.etag).toBe(b.etag); // stable
    const draft = await makeEdition();
    expect(await loadEditionContent(draft.edition.id)).toBeNull();
  });

  it("only an enrolled profile may read it", async () => {
    const { w, profile } = await setup();
    expect(await canReadEdition(profile.id, w.edition.id)).toBe(false);
    expect((await enrollProfile(profile.id, w.code, w.book.slug)).ok).toBe(true);
    expect(await canReadEdition(profile.id, w.edition.id)).toBe(true);
    const other = await prisma.profile.create({ data: { userId: profile.userId, name: "Other", settings: {} } });
    expect(await canReadEdition(other.id, w.edition.id)).toBe(false);
  });
});

describe("collectAudio", () => {
  it("finds word, step and dictation audio once, ignoring non-media urls", () => {
    const c = {
      words: [{ audioUrl: "/api/media/audio/a.mp3" }, { audioUrl: "/api/media/audio/a.mp3" }, { audioUrl: "javascript:x" }, { audioUrl: null }],
      lessons: [{ steps: [
        { type: "listen", payload: { audioUrl: "/api/media/audio/b.mp3", items: [{ kind: "dictation", audioUrl: "https://cdn.x/c.mp3" }] } },
        { type: "quiz", payload: { items: [{ kind: "dictation", audioUrl: "/api/media/audio/d.mp3" }, { kind: "fill", prompt: "x" }] } },
        { type: "exercise", payload: { item: { kind: "dictation", audioUrl: "/api/media/audio/e.mp3" } } },
        { type: "explain", payload: { markdown: "x", audioUrl: "/api/media/audio/NOT.mp3" } },
      ] }],
    } as unknown as Pick<EditionContent, "words" | "lessons">;
    expect(collectAudio(c).sort()).toEqual(["/api/media/audio/a.mp3", "/api/media/audio/b.mp3", "/api/media/audio/d.mp3", "/api/media/audio/e.mp3", "https://cdn.x/c.mp3"]);
  });
});

/** In-memory Cache Storage. */
function memCache() {
  const m = new Map<string, Response>();
  return { m, match: async (u: RequestInfo | URL) => m.get(String(u))?.clone(), put: async (u: RequestInfo | URL, r: Response) => { m.set(String(u), r.clone()); }, delete: async (u: RequestInfo | URL) => m.delete(String(u)) };
}

describe("downloadEdition (client)", () => {
  async function client() {
    const { w, profile } = await setup();
    await enrollProfile(profile.id, w.code, w.book.slug);
    const calls: string[] = [];
    const down = new Set<string>();
    const f = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      calls.push(u);
      if (u.startsWith("/api/content/")) {
        const content = await loadEditionContent(w.edition.id);
        const etag = `"${content!.etag}"`;
        if ((init?.headers as Record<string, string> | undefined)?.["if-none-match"] === etag) return new Response(null, { status: 304 });
        return new Response(JSON.stringify(content), { status: 200, headers: { etag } });
      }
      if (down.has(u)) return new Response("no", { status: 500 });
      return new Response("AUDIO", { status: 200 });
    }) as unknown as typeof fetch;
    return { w, profile, f, calls, down, db: new TilchiDb(`dl-${profile.id}`), cache: memCache() };
  }

  it("stores content and audio, reports progress, and a retry fetches only what failed", async () => {
    const c = await client();
    const [a1] = [...collectAudio((await loadEditionContent(c.w.edition.id))!)];
    c.down.add(a1!);
    const seen: number[] = [];
    const row = await downloadEdition(c.db, c.profile.id, c.w.edition.id, { fetch: c.f, cache: c.cache, onProgress: (p) => seen.push(p.done) });
    expect(row.audio).toHaveLength(2);
    expect(row.audioFailed).toEqual([a1]);
    expect(c.cache.m.size).toBe(1);
    expect(seen.at(-1)).toBe(2);
    expect((await readDownload(c.db, c.w.edition.id))!.content.lessons).toHaveLength(2);

    c.down.clear();
    c.calls.length = 0;
    const again = await downloadEdition(c.db, c.profile.id, c.w.edition.id, { fetch: c.f, cache: c.cache });
    expect(again.audioFailed).toEqual([]);
    expect(c.cache.m.size).toBe(2);
    expect(c.calls.filter((u) => u.startsWith("/api/media/"))).toEqual([a1]); // the cached one is not fetched again
  });

  it("reports offline and auth problems without touching what is stored", async () => {
    const c = await client();
    await downloadEdition(c.db, c.profile.id, c.w.edition.id, { fetch: c.f, cache: c.cache });
    const offline = (async () => { throw new TypeError("offline"); }) as unknown as typeof fetch;
    await expect(downloadEdition(c.db, c.profile.id, c.w.edition.id, { fetch: offline, cache: c.cache })).rejects.toMatchObject({ code: "offline" });
    const denied = (async () => new Response("{}", { status: 401 })) as unknown as typeof fetch;
    await expect(downloadEdition(c.db, c.profile.id, c.w.edition.id, { fetch: denied, cache: c.cache })).rejects.toBeInstanceOf(DownloadError);
    expect(await readDownload(c.db, c.w.edition.id)).toBeDefined();
  });

  it("detects updates with a conditional request, and removal frees the audio", async () => {
    const c = await client();
    await downloadEdition(c.db, c.profile.id, c.w.edition.id, { fetch: c.f, cache: c.cache });
    expect(await updateAvailable(c.db, c.profile.id, c.w.edition.id, c.f)).toBe(false);
    await prisma.word.updateMany({ where: { languageCode: c.w.code }, data: { translation: "mushukcha" } });
    expect(await updateAvailable(c.db, c.profile.id, c.w.edition.id, c.f)).toBe(true);
    await removeDownload(c.db, c.w.edition.id, c.cache);
    expect(await readDownload(c.db, c.w.edition.id)).toBeUndefined();
    expect(c.cache.m.size).toBe(0);
  });
});
