import { prisma } from "@tilchi/db";
import { requireStaff } from "@/server/admin/guard";
import { createBookAction } from "@/server/admin/actions";
import { BookForm } from "@/components/admin/book-form";

export default async function NewBookPage() {
  await requireStaff();
  const languages = await prisma.language.findMany({ orderBy: { name: "asc" }, select: { code: true, name: true } });
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Yangi kitob</h1>
      {languages.length === 0 ? <p>Avval “Tillar” bo‘limida til qo‘shing.</p> : <BookForm action={createBookAction} languages={languages} />}
    </div>
  );
}
