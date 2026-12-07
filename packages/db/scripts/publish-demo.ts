/**
 * DEVELOPMENT ONLY. Publishes the seeded demo books so the learner screens can be tried without
 * a real licensed textbook or an AI key. It skips the admin publish rules on purpose.
 *
 *   pnpm --filter @tilchi/db publish-demo          publish
 *   pnpm --filter @tilchi/db publish-demo --undo   back to draft
 */
import { PrismaClient } from "@prisma/client";
import { en, ru } from "../prisma/seed/data";

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("publish-demo is for development only");
  const host = new URL(process.env.DATABASE_URL!).hostname;
  if (!["localhost", "127.0.0.1", "::1"].includes(host)) throw new Error(`refusing to publish demo books on ${host}`);

  const undo = process.argv.includes("--undo");
  const status = undo ? ("DRAFT" as const) : ("PUBLISHED" as const);
  for (const { book } of [en, ru]) {
    const found = await prisma.book.findUnique({ where: { slug: book.slug }, select: { id: true } });
    if (!found) {
      console.log(`${book.slug}: not found (run the seed first)`);
      continue;
    }
    const edition = { bookId: found.id };
    await prisma.$transaction([
      prisma.book.update({ where: { id: found.id }, data: { status } }),
      prisma.bookEdition.updateMany({ where: edition, data: { status, publishedAt: undo ? null : new Date() } }),
      prisma.lesson.updateMany({ where: { chapter: { edition } }, data: { status } }),
    ]);
    console.log(`${book.slug}: ${status}`);
  }
}

main().finally(() => prisma.$disconnect());
