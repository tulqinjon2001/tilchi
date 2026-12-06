import { prisma, type Prisma } from "@tilchi/db";
import { fail, guarded, ok, parseInput, withNulls, type Result } from "./result";
import { bookInput, contributorInput, editionInput, holderInput, languageInput, licenseInput } from "./schemas";
import { isEditable, type Status } from "./status";
import { PRIVATE_KEY } from "../storage/kinds";
import { getStorage } from "../storage";

// ===== languages =====
export async function saveLanguage(input: unknown): Promise<Result<{ code: string }>> {
  const p = parseInput(languageInput, input);
  if (!p.ok) return p;
  const { code, ...data } = p.data;
  if (!data.isActive) {
    // A language with live books can't be switched off: learners are in the middle of them.
    const live = await prisma.book.count({ where: { languageCode: code, status: "PUBLISHED" } });
    if (live > 0) return fail("Nashr qilingan kitoblari bor tilni o‘chirib bo‘lmaydi");
  }
  await prisma.language.upsert({ where: { code }, create: { code, ...data }, update: withNulls(data, ["ttsVoice"]) });
  return ok({ code });
}

// ===== rights holders =====
export async function createHolder(input: unknown): Promise<Result<{ id: string }>> {
  const p = parseInput(holderInput, input);
  if (!p.ok) return p;
  return ok({ id: (await prisma.rightsHolder.create({ data: p.data })).id });
}

export async function updateHolder(id: string, input: unknown): Promise<Result<{ id: string }>> {
  const p = parseInput(holderInput, input);
  if (!p.ok) return p;
  return guarded(async () => ok({ id: (await prisma.rightsHolder.update({ where: { id }, data: withNulls(p.data, ["bio", "websiteUrl", "logoUrl", "country"]) })).id }));
}

export async function deleteHolder(id: string): Promise<Result> {
  const [books, licenses] = await Promise.all([
    prisma.bookContributor.count({ where: { holderId: id } }),
    prisma.contentLicense.count({ where: { holderId: id } }),
  ]);
  if (books + licenses > 0) return fail("Bu huquq egasi kitob yoki ruxsatga bog‘langan, o‘chirib bo‘lmaydi");
  return guarded(async () => { await prisma.rightsHolder.delete({ where: { id } }); return ok(undefined); });
}

// ===== books =====
export async function createBook(input: unknown): Promise<Result<{ id: string }>> {
  const p = parseInput(bookInput, input);
  if (!p.ok) return p;
  return guarded(async () => ok({ id: (await prisma.book.create({ data: p.data })).id }), {
    unique: "Bu slug band, boshqasini tanlang",
    fk: "Bunday til yo‘q",
  });
}

export async function updateBook(id: string, input: unknown): Promise<Result<{ id: string }>> {
  const p = parseInput(bookInput, input);
  if (!p.ok) return p;
  const current = await prisma.book.findUnique({ where: { id }, include: { editions: { select: { status: true } } } });
  if (!current) return fail("Kitob topilmadi");
  // The slug is part of public URLs, and the language anchors every learner's data.
  const live = current.editions.some((e) => e.status === "PUBLISHED" || e.status === "ARCHIVED");
  if (live && (p.data.slug !== current.slug || p.data.languageCode !== current.languageCode))
    return fail("Nashr qilingan kitobning slug va tilini o‘zgartirib bo‘lmaydi");
  return guarded(async () => ok({ id: (await prisma.book.update({ where: { id }, data: withNulls(p.data, ["subtitle", "coverUrl"]) })).id }), { unique: "Bu slug band, boshqasini tanlang" });
}

export async function deleteBook(id: string): Promise<Result> {
  const editions = await prisma.bookEdition.findMany({ where: { bookId: id }, select: { status: true, _count: { select: { enrollments: true } } } });
  if (editions.some((e) => e.status !== "DRAFT" || e._count.enrollments > 0))
    return fail("Faqat qoralama holatidagi, o‘quvchisiz kitobni o‘chirish mumkin");
  return guarded(async () => { await prisma.book.delete({ where: { id } }); return ok(undefined); });
}

// ===== contributors (how the "Kitob egasi" block is built) =====
const hasAuthor = (roles: string[]) => roles.includes("AUTHOR") || roles.includes("CO_AUTHOR");
const hasOwner = (roles: string[]) => roles.includes("PUBLISHER") || roles.includes("RIGHTS_HOLDER");

export async function addContributor(bookId: string, input: unknown): Promise<Result> {
  const p = parseInput(contributorInput, input);
  if (!p.ok) return p;
  return guarded(async () => { await prisma.bookContributor.create({ data: { bookId, ...p.data } }); return ok(undefined); }, {
    unique: "Bu huquq egasi shu rolda allaqachon qo‘shilgan",
    fk: "Kitob yoki huquq egasi topilmadi",
  });
}

export async function removeContributor(bookId: string, holderId: string, role: string): Promise<Result> {
  const all = await prisma.bookContributor.findMany({ where: { bookId } });
  const rest = all.filter((c) => !(c.holderId === holderId && c.role === role)).map((c) => c.role as string);
  const live = await prisma.bookEdition.count({ where: { bookId, status: "PUBLISHED" } });
  // A live book must always keep an author and a publisher/rights holder on display.
  if (live > 0 && (!hasAuthor(rest) || !hasOwner(rest)))
    return fail("Nashr qilingan kitobda muallif va nashriyot (yoki huquq egasi) qolishi shart");
  await prisma.bookContributor.deleteMany({ where: { bookId, holderId, role: role as never } });
  return ok(undefined);
}

// ===== editions =====
export async function createEdition(bookId: string, input: unknown): Promise<Result<{ id: string }>> {
  const p = parseInput(editionInput, input);
  if (!p.ok) return p;
  return guarded(async () => ok({ id: (await prisma.bookEdition.create({ data: { bookId, ...p.data } })).id }), { fk: "Kitob topilmadi" });
}

export async function updateEdition(id: string, input: unknown): Promise<Result<{ id: string }>> {
  const p = parseInput(editionInput, input);
  if (!p.ok) return p;
  const e = await prisma.bookEdition.findUnique({ where: { id }, select: { status: true } });
  if (!e) return fail("Nashr topilmadi");
  if (!isEditable(e.status as Status)) return fail("Nashr qilingan nashrni tahrirlab bo‘lmaydi, yangi versiya yarating");
  return ok({ id: (await prisma.bookEdition.update({ where: { id }, data: withNulls(p.data, ["year", "isbn"]) })).id });
}

export async function deleteEdition(id: string): Promise<Result> {
  const e = await prisma.bookEdition.findUnique({ where: { id }, select: { status: true, _count: { select: { enrollments: true } } } });
  if (!e) return fail("Nashr topilmadi");
  if (e.status !== "DRAFT" || e._count.enrollments > 0) return fail("Faqat qoralama holatidagi, o‘quvchisiz nashrni o‘chirish mumkin");
  await prisma.bookEdition.delete({ where: { id } });
  return ok(undefined);
}

// ===== licenses (admin only; never exposed by public APIs) =====
const isValidLicense = (l: { expiresAt: Date | null; documentUrl: string | null }, now: Date) =>
  (!l.expiresAt || l.expiresAt > now) && !!l.documentUrl?.trim();

/** After a change, a PUBLISHED edition must still have a valid, documented license. */
async function liveEditionKeepsLicense(tx: Prisma.TransactionClient, editionId: string, now: Date) {
  const e = await tx.bookEdition.findUnique({ where: { id: editionId }, select: { status: true, licenses: true } });
  return !e || e.status !== "PUBLISHED" || e.licenses.some((l) => isValidLicense(l, now));
}

export async function addLicense(editionId: string, input: unknown): Promise<Result<{ id: string }>> {
  const p = parseInput(licenseInput, input);
  if (!p.ok) return p;
  return guarded(async () => ok({ id: (await prisma.contentLicense.create({ data: { editionId, ...p.data } })).id }), { fk: "Nashr yoki huquq egasi topilmadi" });
}

export async function updateLicense(id: string, input: unknown, now = new Date()): Promise<Result> {
  const p = parseInput(licenseInput, input);
  if (!p.ok) return p;
  let oldDoc: string | null = null;
  const r = await prisma.$transaction(async (tx) => {
    const cur = await tx.contentLicense.findUnique({ where: { id }, select: { editionId: true, documentUrl: true } });
    if (!cur) return fail("Ruxsat topilmadi");
    oldDoc = cur.documentUrl;
    await tx.contentLicense.update({ where: { id }, data: withNulls(p.data, ["expiresAt", "documentUrl", "notes"]) });
    if (!(await liveEditionKeepsLicense(tx, cur.editionId, now))) throw new RollbackError("Nashr qilingan kitobda amaldagi, hujjati bor ruxsat qolishi shart");
    return ok(undefined);
  }).catch(rollbackToFail);
  if (r.ok && oldDoc && oldDoc !== (p.data.documentUrl ?? null)) await releaseFile(oldDoc);
  return r;
}

export async function deleteLicense(id: string, now = new Date()): Promise<Result> {
  let oldDoc: string | null = null;
  const r = await prisma.$transaction(async (tx) => {
    const cur = await tx.contentLicense.findUnique({ where: { id }, select: { editionId: true, documentUrl: true } });
    if (!cur) return fail("Ruxsat topilmadi");
    oldDoc = cur.documentUrl;
    await tx.contentLicense.delete({ where: { id } });
    if (!(await liveEditionKeepsLicense(tx, cur.editionId, now))) throw new RollbackError("Nashr qilingan kitobda amaldagi, hujjati bor ruxsat qolishi shart");
    return ok(undefined);
  }).catch(rollbackToFail);
  if (r.ok && oldDoc) await releaseFile(oldDoc);
  return r;
}

class RollbackError extends Error {}
function rollbackToFail(e: unknown): Result<never> {
  if (e instanceof RollbackError) return fail(e.message);
  throw e;
}

/** Licenses that expire within `days` (or already did) on live editions: the admin warning list. */
export async function expiringLicenses(now = new Date(), days = 30) {
  const horizon = new Date(now.getTime() + days * 864e5);
  const rows = await prisma.contentLicense.findMany({
    where: { expiresAt: { not: null, lte: horizon }, edition: { status: "PUBLISHED" } },
    include: { holder: { select: { name: true } }, edition: { select: { id: true, name: true, book: { select: { title: true } } } } },
    orderBy: { expiresAt: "asc" },
  });
  return rows.map((l) => ({
    id: l.id, editionId: l.edition.id, book: l.edition.book.title, edition: l.edition.name, holder: l.holder.name,
    expiresAt: l.expiresAt!, expired: l.expiresAt! <= now,
    daysLeft: Math.ceil((l.expiresAt!.getTime() - now.getTime()) / 864e5),
  }));
}

// ===== private files =====
/**
 * Delete a private file once nothing refers to it. A new edition version copies the source file and
 * license document keys, so one file can be shared by several rows. Storage errors are not fatal:
 * an orphaned file is harmless, a failed save is not.
 */
export async function releaseFile(key: string): Promise<void> {
  if (!PRIVATE_KEY.test(key)) return;
  const [a, b] = await Promise.all([prisma.bookEdition.count({ where: { sourceFileUrl: key } }), prisma.contentLicense.count({ where: { documentUrl: key } })]);
  if (a + b > 0) return;
  try { await getStorage().delete(key); } catch (e) { console.error("[storage] delete failed", key, e); }
}

/** Attach (or clear, with null) the private source PDF of an edition. Admin-only; call sites enforce that. */
export async function setEditionSource(editionId: string, key: string | null): Promise<Result> {
  if (key !== null && !PRIVATE_KEY.test(key)) return fail("Fayl noto‘g‘ri, qayta yuklang");
  if (key !== null && !key.startsWith("private/source/")) return fail("Bu manba PDF emas");
  const e = await prisma.bookEdition.findUnique({ where: { id: editionId }, select: { status: true, sourceFileUrl: true } });
  if (!e) return fail("Nashr topilmadi");
  if (!isEditable(e.status as Status)) return fail("Nashr qilingan nashrni tahrirlab bo‘lmaydi, yangi versiya yarating");
  await prisma.bookEdition.update({ where: { id: editionId }, data: { sourceFileUrl: key } });
  if (e.sourceFileUrl && e.sourceFileUrl !== key) await releaseFile(e.sourceFileUrl);
  return ok(undefined);
}
