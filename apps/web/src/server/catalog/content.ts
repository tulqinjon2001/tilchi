import { createHash } from "node:crypto";
import { prisma } from "@tilchi/db";
import { toPublicPayload, type StepType } from "@tilchi/content-schema";
import type { EditionContent } from "@/lib/content-types";

/** A profile may download an edition it has started, as long as the edition is (or was) published. */
export async function canReadEdition(profileId: string, editionId: string): Promise<boolean> {
  const e = await prisma.bookEnrollment.findFirst({
    where: { profileId, editionId, edition: { status: { in: ["PUBLISHED", "ARCHIVED"] }, publishedAt: { not: null } } },
    select: { id: true },
  });
  return !!e;
}

/**
 * The offline package of an edition. Built from explicit selects and PUBLIC step payloads only
 * (answer keys, AI guides, eval cases and licenses are never read). The etag is a hash of the
 * content itself, so any edit to a published word still invalidates devices' copies.
 */
export async function loadEditionContent(editionId: string): Promise<EditionContent | null> {
  const e = await prisma.bookEdition.findFirst({
    where: { id: editionId, status: { in: ["PUBLISHED", "ARCHIVED"] }, publishedAt: { not: null } },
    select: {
      id: true, name: true, version: true,
      book: { select: { title: true, languageCode: true } },
      chapters: {
        orderBy: { order: "asc" },
        select: {
          id: true, order: true, title: true,
          lessons: {
            where: { status: "PUBLISHED" }, orderBy: { order: "asc" },
            select: {
              id: true, order: true, title: true, slug: true, pageRef: true, passScore: true, xpReward: true,
              steps: { orderBy: { order: "asc" }, select: { id: true, order: true, type: true, payload: true } },
              words: { select: { word: { select: { id: true, lemma: true, pos: true, translation: true, example: true, audioUrl: true } } } },
            },
          },
        },
      },
    },
  });
  if (!e) return null;

  const words = new Map<string, EditionContent["words"][number]>();
  const lessons = e.chapters.flatMap((c) => c.lessons.map((l) => {
    for (const w of l.words) words.set(w.word.id, w.word);
    return {
      id: l.id, chapterId: c.id, order: l.order, title: l.title, slug: l.slug, pageRef: l.pageRef, passScore: l.passScore, xpReward: l.xpReward,
      wordIds: l.words.map((w) => w.word.id).sort(),
      steps: l.steps.map((s) => ({ id: s.id, order: s.order, type: s.type as StepType, payload: toPublicPayload(s.type as StepType, s.payload) })),
    };
  }));
  const body = {
    editionId: e.id, version: e.version, name: e.name, bookTitle: e.book.title, languageCode: e.book.languageCode,
    chapters: e.chapters.filter((c) => c.lessons.length > 0).map((c) => ({ id: c.id, order: c.order, title: c.title })),
    lessons, words: [...words.values()].sort((a, b) => a.id.localeCompare(b.id)),
  };
  const etag = createHash("sha1").update(JSON.stringify(body)).digest("hex").slice(0, 16);
  return { ...body, etag };
}
