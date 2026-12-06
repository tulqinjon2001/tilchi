import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@tilchi/db";
import { changeEditionStatus, createNewVersion } from "@/server/admin/editions";
import { enrollProfile } from "@/server/catalog/enroll";
import { getPublishedBook, groupHolders, listPublishedBooks } from "@/server/catalog/public";
import { makeEdition } from "./fixtures-admin";
let n = 0;
async function makeUser() {
  const user = await prisma.user.create({ data: { name: "T", email: `cat-${Date.now()}-${++n}@x.test` } });
  return { profile: await prisma.profile.create({ data: { userId: user.id, name: "P", settings: {} } }) };
}

afterAll(async () => { await prisma.$disconnect(); });

/** Every key name anywhere in a value. */
const keys = (v: unknown, out = new Set<string>()): Set<string> => {
  if (Array.isArray(v)) v.forEach((x) => keys(x, out));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { out.add(k); keys(x, out); }
  return out;
};
const publish = async (w: Awaited<ReturnType<typeof makeEdition>>) => {
  expect((await changeEditionStatus(w.edition.id, "REVIEW", "ADMIN")).ok).toBe(true);
  expect((await changeEditionStatus(w.edition.id, "PUBLISHED", "ADMIN")).ok).toBe(true);
};

describe("public catalog", () => {
  it("shows only published books and never exposes licenses, documents or source files", async () => {
    const draft = await makeEdition();
    const live = await makeEdition();
    await prisma.bookEdition.update({ where: { id: live.edition.id }, data: { sourceFileUrl: "private/source/00000000-0000-4000-8000-000000000001.pdf" } });
    await publish(live);

    expect(await listPublishedBooks(draft.code)).toEqual([]);
    expect(await getPublishedBook(draft.code, draft.book.slug)).toBeNull();

    const list = await listPublishedBooks(live.code);
    expect(list.map((b) => b.slug)).toEqual([live.book.slug]);
    const book = await getPublishedBook(live.code, live.book.slug);
    expect(book).not.toBeNull();

    const all = keys([list, book]);
    for (const secret of ["licenses", "license", "documentUrl", "sourceFileUrl", "expiresAt", "grantedAt", "scope", "notes", "aiGuide", "evalCases", "steps", "payload", "answerKeys"])
      expect(all.has(secret), secret).toBe(false);
    const text = JSON.stringify([list, book]);
    expect(text).not.toContain("private/");
    expect(text).not.toContain("doc.pdf");
  });

  it("is language-scoped, and shows the owner block with public holder info only", async () => {
    const w = await makeEdition();
    await publish(w);
    expect(await getPublishedBook("zz-other", w.book.slug)).toBeNull();
    const b = (await getPublishedBook(w.code, w.book.slug))!;
    expect(b.holders.map((h) => [h.name, h.kind])).toEqual([["Pub", "owner"], ["Author", "author"]]);
    expect(b.owner).toBe("Pub");
    expect(b.authors).toEqual(["Author"]);
    expect(Object.keys(b.holders[0]!).sort()).toEqual(["bio", "country", "kind", "logoUrl", "name", "roles", "type", "websiteUrl"]);
    expect(b.chapters[0]!.lessons[0]).toMatchObject({ slug: "l1" });
  });

  it("a book disappears when archived, and a new draft version does not replace the live edition", async () => {
    const w = await makeEdition();
    await publish(w);
    const v2 = await createNewVersion(w.edition.id);
    if (!v2.ok) throw new Error("setup");
    const b = (await getPublishedBook(w.code, w.book.slug))!;
    expect(b.editionId).toBe(w.edition.id); // draft v2 is invisible to learners
    await prisma.bookEdition.updateMany({ where: { bookId: w.book.id }, data: { status: "ARCHIVED" } });
    await prisma.book.update({ where: { id: w.book.id }, data: { status: "ARCHIVED" } });
    expect(await getPublishedBook(w.code, w.book.slug)).toBeNull();
  });

  it("groupHolders merges a holder with several roles, ranks owners before authors before others", () => {
    const h = (name: string) => ({ name, type: "ORGANIZATION", bio: null, websiteUrl: null, logoUrl: null, country: null });
    const r = groupHolders([
      { role: "AUTHOR", order: 0, holder: h("A") }, { role: "PUBLISHER", order: 1, holder: h("P") },
      { role: "RIGHTS_HOLDER", order: 2, holder: h("A") }, { role: "ILLUSTRATOR", order: 3, holder: h("I") },
    ]);
    expect(r.map((x) => [x.name, x.kind, x.roles])).toEqual([["A", "owner", ["AUTHOR", "RIGHTS_HOLDER"]], ["P", "owner", ["PUBLISHER"]], ["I", "other", ["ILLUSTRATOR"]]]);
  });
});

describe("enrollment", () => {
  it("enrolls idempotently and unlocks only the first lesson", async () => {
    const w = await makeEdition({ lessons: 3 });
    await publish(w);
    const { profile } = await makeUser();
    const a = await enrollProfile(profile.id, w.code, w.book.slug);
    expect(a.ok).toBe(true);
    await enrollProfile(profile.id, w.code, w.book.slug);
    const en = await prisma.bookEnrollment.findMany({ where: { profileId: profile.id }, include: { progress: true } });
    expect(en).toHaveLength(1);
    expect(en[0]!.progress).toHaveLength(1);
    expect(en[0]!.progress[0]!.lessonId).toBe(w.lessonIds[0]);
    expect(en[0]!.progress[0]!.unlockedAt).not.toBeNull();
  });

  it("refuses unpublished books and wrong languages", async () => {
    const w = await makeEdition();
    const { profile } = await makeUser();
    expect(await enrollProfile(profile.id, w.code, w.book.slug)).toMatchObject({ ok: false });
    await publish(w);
    expect(await enrollProfile(profile.id, "zz-other", w.book.slug)).toMatchObject({ ok: false });
    expect(await prisma.bookEnrollment.count({ where: { profileId: profile.id } })).toBe(0);
  });
});
