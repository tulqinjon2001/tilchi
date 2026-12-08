import { PDFDocument } from "pdf-lib";
import { fail, ok, type Result } from "./result";

/** One lesson at a time: more pages make the model skip and summarise, and cost more. */
export const MAX_PAGES = 10;

/**
 * A new PDF holding only pages `from`..`to` (1-based, as a PDF viewer numbers them), so the rest of the
 * book never leaves the server.
 */
export async function cutPages(source: Uint8Array, from: number, to: number): Promise<Result<{ pdf: Uint8Array; total: number }>> {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from) return fail("Sahifa oralig‘i noto‘g‘ri");
  if (to - from + 1 > MAX_PAGES) return fail(`Bir martada ${MAX_PAGES} sahifadan ko‘p bo‘lmasin`);
  let book: PDFDocument;
  try {
    book = await PDFDocument.load(source);
  } catch {
    return fail("PDF o‘qilmadi: fayl buzilgan yoki parol bilan himoyalangan");
  }
  const total = book.getPageCount();
  if (to > total) return fail(`Kitobda ${total} sahifa bor`);
  const part = await PDFDocument.create();
  const pages = await part.copyPages(book, Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i));
  for (const page of pages) part.addPage(page);
  return ok({ pdf: await part.save(), total });
}
