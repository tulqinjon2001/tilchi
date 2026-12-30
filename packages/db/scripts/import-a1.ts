/**
 * Adds the 12-lesson A1 Russian course as a draft book. Safe to run again: an existing course is left alone.
 *
 *   pnpm --filter @tilchi/db import-a1
 */
import { PrismaClient } from "@prisma/client";
import { A1_SLUG, importA1 } from "../prisma/seed/a1";

const prisma = new PrismaClient();

importA1(prisma)
  .then((r) => console.log(r.created ? `${A1_SLUG}: ${r.lessons} lessons added as a draft` : `${A1_SLUG}: already there, nothing changed`))
  .finally(() => prisma.$disconnect());
