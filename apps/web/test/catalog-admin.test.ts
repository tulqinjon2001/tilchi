import { describe, expect, it, afterAll } from "vitest";
import { prisma } from "@tilchi/db";
import {
  addContributor, addLicense, createBook, createEdition, createHolder, deleteBook, deleteEdition, deleteHolder,
  deleteLicense, expiringLicenses, removeContributor, saveLanguage, updateBook, updateEdition, updateHolder, updateLicense,
} from "@/server/admin/catalog-admin";
import { makeEdition } from "./fixtures-admin";

afterAll(async () => { await prisma.$disconnect(); });

let n = 0;
const slug = () => `book-${Date.now()}-${++n}`;
const bookData = (languageCode: string, over: object = {}) => ({
  languageCode, slug: slug(), title: "T", description: "d", levelFrom: "A0", levelTo: "A1", ...over,
});
const must = <T>(r: { ok: boolean; data?: T; error?: string }) => { if (!r.ok) throw new Error(r.error); return r.data as T; };

describe("languages", () => {
  it("creates, updates, and refuses to deactivate a language with live books", async () => {
    const code = `x${++n}`.slice(0, 3).replace(/\d/g, "q");
    must(await saveLanguage({ code, name: "Test", isActive: true }));
    must(await saveLanguage({ code, name: "Renamed", isActive: true }));
    expect((await prisma.language.findUniqueOrThrow({ where: { code } })).name).toBe("Renamed");

    const w = await makeEdition({ status: "PUBLISHED" });
    await prisma.book.update({ where: { id: w.book.id }, data: { status: "PUBLISHED" } });
    const res = await saveLanguage({ code: w.code, name: "T", isActive: false });
    expect(res.ok).toBe(false);
    expect((await prisma.language.findUniqueOrThrow({ where: { code: w.code } })).isActive).toBe(false); // default false in fixture; unchanged
  });
});

describe("rights holders", () => {
  it("create / update / delete, but not while referenced", async () => {
    const { id } = must(await createHolder({ name: "H", type: "PUBLISHER", bio: "b" }));
    must(await updateHolder(id, { name: "H2", type: "PUBLISHER" }));
    expect((await prisma.rightsHolder.findUniqueOrThrow({ where: { id } })).name).toBe("H2");

    const w = await makeEdition();
    expect(await deleteHolder(w.author.id)).toMatchObject({ ok: false });
    expect(await deleteHolder(id)).toMatchObject({ ok: true });
    expect(await updateHolder("nope", { name: "x", type: "AUTHOR" })).toMatchObject({ ok: false, error: "Yozuv topilmadi" });
  });
});

describe("clearing optional fields on edit", () => {
  it("a blank field is cleared, not silently kept", async () => {
    const { id } = must(await createHolder({ name: "H", type: "PUBLISHER", bio: "bio", websiteUrl: "https://x.uz", country: "UZ" }));
    must(await updateHolder(id, { name: "H", type: "PUBLISHER", bio: "", websiteUrl: "", country: "" }));
    expect(await prisma.rightsHolder.findUniqueOrThrow({ where: { id } })).toMatchObject({ bio: null, websiteUrl: null, country: null });

    const w = await makeEdition();
    must(await updateEdition(w.edition.id, { name: "n", year: "2020", isbn: "978-3-16-148410-0" }));
    must(await updateEdition(w.edition.id, { name: "n", year: "", isbn: "" }));
    expect(await prisma.bookEdition.findUniqueOrThrow({ where: { id: w.edition.id } })).toMatchObject({ year: null, isbn: null });
  });
});

describe("books", () => {
  it("rejects a duplicate slug and an unknown language with readable messages", async () => {
    const w = await makeEdition();
    expect(await createBook(bookData(w.code, { slug: w.book.slug }))).toMatchObject({ ok: false, error: expect.stringContaining("slug") });
    expect(await createBook(bookData("zz-none"))).toMatchObject({ ok: false, error: "Bunday til yo‘q" });
    must(await createBook(bookData(w.code)));
  });

  it("slug and language are frozen once an edition is live", async () => {
    const w = await makeEdition({ status: "PUBLISHED" });
    const same = { languageCode: w.code, slug: w.book.slug, title: "New title", description: "d", levelFrom: "A0", levelTo: "A1" };
    expect(await updateBook(w.book.id, same)).toMatchObject({ ok: true });
    expect((await prisma.book.findUniqueOrThrow({ where: { id: w.book.id } })).title).toBe("New title");
    expect(await updateBook(w.book.id, { ...same, slug: "other-slug" })).toMatchObject({ ok: false });
  });

  it("deleting: only drafts with no learners", async () => {
    const draft = await makeEdition();
    expect(await deleteBook(draft.book.id)).toMatchObject({ ok: true });
    const live = await makeEdition({ status: "PUBLISHED" });
    expect(await deleteBook(live.book.id)).toMatchObject({ ok: false });
    expect(await prisma.book.count({ where: { id: live.book.id } })).toBe(1);
  });
});

describe("contributors", () => {
  it("add, reject duplicates, remove", async () => {
    const w = await makeEdition();
    const illus = must(await createHolder({ name: "I", type: "AUTHOR", bio: "b" }));
    must(await addContributor(w.book.id, { holderId: illus.id, role: "ILLUSTRATOR" }));
    expect(await addContributor(w.book.id, { holderId: illus.id, role: "ILLUSTRATOR" })).toMatchObject({ ok: false, error: expect.stringContaining("allaqachon") });
    expect(await addContributor(w.book.id, { holderId: "nope", role: "AUTHOR" })).toMatchObject({ ok: false });
    expect(await removeContributor(w.book.id, illus.id, "ILLUSTRATOR")).toMatchObject({ ok: true });
  });

  it("a live book keeps its author and publisher on display", async () => {
    const w = await makeEdition({ status: "PUBLISHED" });
    expect(await removeContributor(w.book.id, w.author.id, "AUTHOR")).toMatchObject({ ok: false });
    expect(await removeContributor(w.book.id, w.publisher.id, "PUBLISHER")).toMatchObject({ ok: false });
    expect(await prisma.bookContributor.count({ where: { bookId: w.book.id } })).toBe(2);
    // adding a rights holder first makes removing the publisher fine
    const rh = must(await createHolder({ name: "RH", type: "ORGANIZATION", bio: "b" }));
    must(await addContributor(w.book.id, { holderId: rh.id, role: "RIGHTS_HOLDER" }));
    expect(await removeContributor(w.book.id, w.publisher.id, "PUBLISHER")).toMatchObject({ ok: true });
  });
});

describe("editions", () => {
  it("metadata is editable in draft, locked once published; delete only drafts", async () => {
    const w = await makeEdition();
    must(await updateEdition(w.edition.id, { name: "2-nashr", year: "2024", isbn: "978-3-16-148410-0" }));
    expect(await prisma.bookEdition.findUniqueOrThrow({ where: { id: w.edition.id } })).toMatchObject({ name: "2-nashr", year: 2024 });

    const live = await makeEdition({ status: "PUBLISHED" });
    expect(await updateEdition(live.edition.id, { name: "hack" })).toMatchObject({ ok: false });
    expect(await deleteEdition(live.edition.id)).toMatchObject({ ok: false });
    expect(await deleteEdition(w.edition.id)).toMatchObject({ ok: true });
    expect((await createEdition("nope", { name: "x" })).ok).toBe(false);
  });

  it("an edition with learners cannot be deleted", async () => {
    const w = await makeEdition();
    const user = await prisma.user.create({ data: { name: "u", email: `u${Date.now()}@x.test` } });
    const profile = await prisma.profile.create({ data: { userId: user.id, name: "p", settings: {} } });
    await prisma.bookEnrollment.create({ data: { profileId: profile.id, editionId: w.edition.id } });
    expect(await deleteEdition(w.edition.id)).toMatchObject({ ok: false });
    expect(await deleteBook(w.book.id)).toMatchObject({ ok: false });
  });
});

describe("licenses", () => {
  const data = (holderId: string, over: object = {}) => ({ holderId, scope: "matn", grantedAt: "2026-01-01", expiresAt: "2099-01-01", documentUrl: "private/license/00000000-0000-4000-8000-00000000000a.pdf", ...over });

  it("add / update / delete on a draft", async () => {
    const w = await makeEdition();
    const { id } = must(await addLicense(w.edition.id, data(w.publisher.id)));
    must(await updateLicense(id, data(w.publisher.id, { scope: "audio" })));
    expect((await prisma.contentLicense.findUniqueOrThrow({ where: { id } })).scope).toBe("audio");
    expect(await deleteLicense(id)).toMatchObject({ ok: true });
  });

  it("a live edition can't lose its last valid license, but can renew it", async () => {
    const w = await makeEdition({ status: "PUBLISHED" });
    const lic = await prisma.contentLicense.findFirstOrThrow({ where: { editionId: w.edition.id } });
    expect(await deleteLicense(lic.id)).toMatchObject({ ok: false });
    expect(await prisma.contentLicense.count({ where: { editionId: w.edition.id } })).toBe(1);
    // expiring it in the past or dropping the document is refused (rolled back)
    expect(await updateLicense(lic.id, data(w.publisher.id, { expiresAt: "2026-02-01" }))).toMatchObject({ ok: false });
    expect(await updateLicense(lic.id, data(w.publisher.id, { documentUrl: "" }))).toMatchObject({ ok: false });
    expect((await prisma.contentLicense.findUniqueOrThrow({ where: { id: lic.id } })).documentUrl).toBe("private/doc.pdf");
    // renewal: add the new one, then the old one may go
    must(await addLicense(w.edition.id, data(w.publisher.id, { documentUrl: "private/license/00000000-0000-4000-8000-00000000000b.pdf" })));
    expect(await deleteLicense(lic.id)).toMatchObject({ ok: true });
  });

  it("expiry warning: live editions only, within 30 days or already expired", async () => {
    const now = new Date("2026-06-01T00:00:00Z");
    const soon = await makeEdition({ status: "PUBLISHED" });
    const far = await makeEdition({ status: "PUBLISHED" });
    const draft = await makeEdition();
    await prisma.contentLicense.updateMany({ where: { editionId: soon.edition.id }, data: { expiresAt: new Date("2026-06-20") } });
    await prisma.contentLicense.updateMany({ where: { editionId: draft.edition.id }, data: { expiresAt: new Date("2026-06-05") } });
    await prisma.contentLicense.updateMany({ where: { editionId: far.edition.id }, data: { expiresAt: new Date("2026-09-01") } });
    const mine = (await expiringLicenses(now)).filter((l) => [soon.edition.id, far.edition.id, draft.edition.id].includes(l.editionId));
    expect(mine.map((l) => l.editionId)).toEqual([soon.edition.id]);
    expect(mine[0]).toMatchObject({ daysLeft: 19, expired: false });
    await prisma.contentLicense.updateMany({ where: { editionId: far.edition.id }, data: { expiresAt: new Date("2026-05-01") } });
    const after = (await expiringLicenses(now)).find((l) => l.editionId === far.edition.id);
    expect(after).toMatchObject({ expired: true });
  });
});
