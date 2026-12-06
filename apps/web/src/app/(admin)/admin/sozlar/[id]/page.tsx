import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@tilchi/db";
import { requireStaff } from "@/server/admin/guard";
import { deleteWordAction, updateWordAction } from "@/server/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Section } from "@/components/admin/fields";
import { WordFields } from "@/components/admin/word-fields";

export default async function WordPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const word = await prisma.word.findUnique({ where: { id } });
  if (!word) notFound();
  const [languages, live, lessons, cards] = await Promise.all([
    prisma.language.findMany({ orderBy: { name: "asc" } }),
    prisma.lessonWord.count({ where: { wordId: id, lesson: { chapter: { edition: { status: { in: ["PUBLISHED", "ARCHIVED"] } } } } } }),
    prisma.lessonWord.count({ where: { wordId: id } }),
    prisma.userCard.count({ where: { wordId: id } }),
  ]);
  const frozen = live + cards > 0;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link href="/admin/sozlar" className="text-sm underline">← So‘zlar</Link>
        <h1 className="mt-1 text-2xl font-semibold">{word.lemma}</h1>
        <p className="text-sm text-neutral-500">{lessons} ta darsda · {cards} ta kartochkada</p>
      </div>
      <Section title="So‘z" hint={frozen ? "So‘z nashr qilingan darsda yoki o‘quvchilar kartochkasida ishlatilgan: so‘z, turkum va tilni o‘zgartirib bo‘lmaydi." : undefined}>
        <ActionForm action={updateWordAction.bind(null, id)} submit="Saqlash">
          {/* disabled inputs are not submitted, so frozen identity is sent as hidden fields */}
          {frozen && (<>
            <input type="hidden" name="languageCode" value={word.languageCode} />
            <input type="hidden" name="lemma" value={word.lemma} />
            <input type="hidden" name="pos" value={word.pos ?? ""} />
          </>)}
          <WordFields languages={languages.map((l) => ({ value: l.code, label: l.name }))} w={word} lockIdentity={frozen} />
        </ActionForm>
      </Section>
      {lessons + cards === 0 && (
        <Section title="Xavfli amallar">
          <ActionForm action={deleteWordAction.bind(null, id)} submit="So‘zni o‘chirish" variant="danger" confirm="So‘z o‘chirilsinmi?" />
        </Section>
      )}
    </div>
  );
}
