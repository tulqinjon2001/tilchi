import { describe, expect, it, afterAll } from "vitest";
import { prisma } from "@tilchi/db";
import { changeEditionStatus, createNewVersion, previewPublishIssues } from "@/server/admin/editions";
import { makeEdition } from "./fixtures-admin";

afterAll(async () => { await prisma.$disconnect(); });

describe("publishing", () => {
  it("DRAFT -> REVIEW -> PUBLISHED goes live: edition, lessons and book", async () => {
    const w = await makeEdition({ lessons: 2 });
    expect(await changeEditionStatus(w.edition.id, "REVIEW", "EDITOR")).toEqual({ ok: true, status: "REVIEW" });
    const now = new Date();
    expect(await changeEditionStatus(w.edition.id, "PUBLISHED", "ADMIN", now)).toEqual({ ok: true, status: "PUBLISHED" });

    const e = await prisma.bookEdition.findUniqueOrThrow({ where: { id: w.edition.id } });
    expect(e.status).toBe("PUBLISHED");
    expect(e.publishedAt?.getTime()).toBe(now.getTime());
    expect((await prisma.book.findUniqueOrThrow({ where: { id: w.book.id } })).status).toBe("PUBLISHED");
    expect(await prisma.lesson.count({ where: { id: { in: w.lessonIds }, status: "PUBLISHED" } })).toBe(2);
  });

  it("an editor cannot publish; the edition stays in review", async () => {
    const w = await makeEdition({ status: "REVIEW" });
    expect(await changeEditionStatus(w.edition.id, "PUBLISHED", "EDITOR")).toMatchObject({ ok: false, reason: "forbidden_transition" });
    expect((await prisma.bookEdition.findUniqueOrThrow({ where: { id: w.edition.id } })).status).toBe("REVIEW");
  });

  it("cannot skip review", async () => {
    const w = await makeEdition();
    expect(await changeEditionStatus(w.edition.id, "PUBLISHED", "ADMIN")).toMatchObject({ ok: false, reason: "forbidden_transition" });
  });

  it("blocked by failing rules: returns every issue and changes nothing", async () => {
    const w = await makeEdition({ status: "REVIEW" });
    await prisma.contentLicense.deleteMany({ where: { editionId: w.edition.id } });
    await prisma.lessonAiGuide.deleteMany({ where: { lessonId: { in: w.lessonIds } } });
    const res = await changeEditionStatus(w.edition.id, "PUBLISHED", "ADMIN");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.issues!.map((i) => i.code).sort()).toEqual(["guide.missing", "license.missing"]);
    const e = await prisma.bookEdition.findUniqueOrThrow({ where: { id: w.edition.id } });
    expect(e).toMatchObject({ status: "REVIEW", publishedAt: null });
    expect((await prisma.book.findUniqueOrThrow({ where: { id: w.book.id } })).status).toBe("DRAFT");
    expect((await previewPublishIssues(w.edition.id))!.length).toBe(2);
  });

  it("an expired license blocks publishing at the moment of publishing", async () => {
    const w = await makeEdition({ status: "REVIEW" });
    await prisma.contentLicense.updateMany({ where: { editionId: w.edition.id }, data: { expiresAt: new Date("2026-01-02") } });
    const res = await changeEditionStatus(w.edition.id, "PUBLISHED", "ADMIN");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.issues!.map((i) => i.code)).toEqual(["license.expired"]);
  });

  it("editing a lesson after the AI eval makes it stale and blocks publishing until re-run", async () => {
    const w = await makeEdition({ status: "REVIEW" });
    await new Promise((r) => setTimeout(r, 2100)); // fixture evals are stamped ~1s ahead
    await prisma.lesson.update({ where: { id: w.lessonIds[0]! }, data: { title: "Edited" } });
    const res = await changeEditionStatus(w.edition.id, "PUBLISHED", "ADMIN");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.issues!.map((i) => i.code)).toEqual(["eval.stale"]);
  });

  it("two concurrent publishes: one wins, the other is refused (no double publish)", async () => {
    const w = await makeEdition({ status: "REVIEW" });
    const [a, b] = await Promise.all([
      changeEditionStatus(w.edition.id, "PUBLISHED", "ADMIN"),
      changeEditionStatus(w.edition.id, "PUBLISHED", "ADMIN"),
    ]);
    expect([a.ok, b.ok].sort()).toEqual([false, true]);
  });

  it("unknown edition", async () => {
    expect(await changeEditionStatus("nope", "REVIEW", "ADMIN")).toMatchObject({ ok: false, reason: "not_found" });
  });
});

describe("archiving", () => {
  it("archiving the last live edition archives the book; another live edition keeps it up", async () => {
    const w = await makeEdition({ status: "REVIEW" });
    await changeEditionStatus(w.edition.id, "PUBLISHED", "ADMIN");
    const v2 = await createNewVersion(w.edition.id);
    if (!v2.ok) throw new Error("setup");
    await prisma.bookEdition.update({ where: { id: v2.editionId }, data: { status: "PUBLISHED", publishedAt: new Date() } });

    await changeEditionStatus(w.edition.id, "ARCHIVED", "ADMIN");
    expect((await prisma.book.findUniqueOrThrow({ where: { id: w.book.id } })).status).toBe("PUBLISHED");
    await changeEditionStatus(v2.editionId, "ARCHIVED", "ADMIN");
    expect((await prisma.book.findUniqueOrThrow({ where: { id: w.book.id } })).status).toBe("ARCHIVED");
  });
});

describe("new edition version", () => {
  it("clones structure, keeps eval results, leaves the live edition and progress untouched", async () => {
    const w = await makeEdition({ lessons: 2 });
    await changeEditionStatus(w.edition.id, "REVIEW", "EDITOR");
    await changeEditionStatus(w.edition.id, "PUBLISHED", "ADMIN");

    const res = await createNewVersion(w.edition.id);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const copy = await prisma.bookEdition.findUniqueOrThrow({
      where: { id: res.editionId },
      include: { licenses: true, chapters: { include: { lessons: { include: { steps: true, aiGuide: true, evalCases: true } } } } },
    });
    expect(copy).toMatchObject({ version: 2, status: "DRAFT", bookId: w.book.id });
    expect(copy.licenses.length).toBe(1);
    const lessons = copy.chapters.flatMap((c) => c.lessons);
    expect(lessons.length).toBe(2);
    for (const l of lessons) {
      expect(l.status).toBe("DRAFT");
      expect(l.steps.length).toBe(3);
      expect(l.aiGuide).not.toBeNull();
      expect(l.evalCases.length).toBe(20);
      expect(l.evalCases.every((c) => c.lastPassed === true)).toBe(true);
    }
    // Different rows from the live edition, which is unchanged.
    expect(lessons.map((l) => l.id).some((id) => w.lessonIds.includes(id))).toBe(false);
    expect((await prisma.bookEdition.findUniqueOrThrow({ where: { id: w.edition.id } })).status).toBe("PUBLISHED");
    // An unchanged copy is immediately publishable: carried-over evals are not stale.
    expect(await previewPublishIssues(res.editionId)).toEqual([]);
  });

  it("only a published edition can be versioned, and only one open draft per book", async () => {
    const w = await makeEdition();
    expect(await createNewVersion(w.edition.id)).toMatchObject({ ok: false, reason: "not_published" });
    await prisma.bookEdition.update({ where: { id: w.edition.id }, data: { status: "PUBLISHED" } });
    const first = await createNewVersion(w.edition.id);
    expect(first.ok).toBe(true);
    expect(await createNewVersion(w.edition.id)).toMatchObject({ ok: false, reason: "draft_exists" });
    expect(await createNewVersion("nope")).toMatchObject({ ok: false, reason: "not_found" });
  });
});
