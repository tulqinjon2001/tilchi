import { prisma, type Prisma } from "@tilchi/db";
import { checkPublishRules, type PublishInput, type PublishIssue } from "./publish-rules";
import { canTransition, type Status } from "./status";

type Db = Prisma.TransactionClient;

export type TransitionResult =
  | { ok: true; status: Status }
  | { ok: false; reason: "not_found" | "forbidden_transition" | "blocked"; issues?: PublishIssue[] };

/** Snapshot of everything the publish rules look at. */
export async function loadPublishInput(db: Db, editionId: string): Promise<PublishInput | null> {
  const e = await db.bookEdition.findUnique({
    where: { id: editionId },
    include: {
      book: { include: { contributors: { include: { holder: true } } } },
      licenses: true,
      chapters: {
        orderBy: { order: "asc" },
        include: { lessons: { orderBy: { order: "asc" }, include: { steps: { orderBy: { order: "asc" } }, aiGuide: true, evalCases: true } } },
      },
    },
  });
  if (!e) return null;
  return {
    book: {
      title: e.book.title, description: e.book.description, levelFrom: e.book.levelFrom, levelTo: e.book.levelTo,
      contributors: e.book.contributors.map((c) => ({ role: c.role, holder: { name: c.holder.name, bio: c.holder.bio } })),
    },
    licenses: e.licenses.map((l) => ({ expiresAt: l.expiresAt, documentUrl: l.documentUrl })),
    chapters: e.chapters.map((c) => ({
      id: c.id, title: c.title,
      lessons: c.lessons.map((l) => ({
        id: l.id, title: l.title, passScore: l.passScore, updatedAt: l.updatedAt,
        steps: l.steps.map((s) => ({ id: s.id, type: s.type, payload: s.payload })),
        aiGuide: l.aiGuide && {
          goals: l.aiGuide.goals, grammarNotes: l.aiGuide.grammarNotes, scopeLimits: l.aiGuide.scopeLimits,
          answerKeys: l.aiGuide.answerKeys, updatedAt: l.aiGuide.updatedAt,
        },
        evalCases: l.evalCases.map((c) => ({ lastPassed: c.lastPassed, lastRunAt: c.lastRunAt })),
      })),
    })),
  };
}

/** Same check the "Nashr qilish" screen shows, without changing anything. */
export async function previewPublishIssues(editionId: string): Promise<PublishIssue[] | null> {
  const input = await loadPublishInput(prisma, editionId);
  return input && checkPublishRules(input);
}

/**
 * Move an edition through DRAFT -> REVIEW -> PUBLISHED -> ARCHIVED.
 * The publish rules are re-run INSIDE the transaction on a locked row, so a stale screen or a
 * concurrent edit can never publish something that fails the gate.
 */
export async function changeEditionStatus(editionId: string, to: Status, role: string | undefined, now = new Date()): Promise<TransitionResult> {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ status: Status }[]>`SELECT status FROM "BookEdition" WHERE id = ${editionId} FOR UPDATE`;
    const current = rows[0]?.status;
    if (!current) return { ok: false, reason: "not_found" } as const;
    if (!canTransition(current, to, role)) return { ok: false, reason: "forbidden_transition" } as const;

    const edition = await tx.bookEdition.findUniqueOrThrow({ where: { id: editionId }, select: { bookId: true } });

    if (to === "PUBLISHED") {
      const input = await loadPublishInput(tx, editionId);
      const issues = input ? checkPublishRules(input, now) : [];
      if (issues.length > 0) return { ok: false, reason: "blocked", issues } as const;
      await tx.bookEdition.update({ where: { id: editionId }, data: { status: "PUBLISHED", publishedAt: now } });
      await tx.lesson.updateMany({ where: { chapter: { editionId } }, data: { status: "PUBLISHED" } });
      await tx.book.update({ where: { id: edition.bookId }, data: { status: "PUBLISHED" } });
    } else if (to === "ARCHIVED") {
      await tx.bookEdition.update({ where: { id: editionId }, data: { status: "ARCHIVED" } });
      const stillLive = await tx.bookEdition.count({ where: { bookId: edition.bookId, status: "PUBLISHED" } });
      if (stillLive === 0) await tx.book.update({ where: { id: edition.bookId }, data: { status: "ARCHIVED" } });
    } else {
      await tx.bookEdition.update({ where: { id: editionId }, data: { status: to } });
    }
    return { ok: true, status: to } as const;
  });
}

export type NewVersionResult = { ok: true; editionId: string } | { ok: false; reason: "not_found" | "not_published" | "draft_exists" };

/**
 * Edits after publishing happen on a copy. Learners stay enrolled in the exact edition they started,
 * so their progress is untouched. Eval results and timestamps are carried over, so unchanged lessons
 * don't need re-testing; anything edited afterwards becomes stale and must be re-evaluated.
 */
export async function createNewVersion(editionId: string): Promise<NewVersionResult> {
  return prisma.$transaction(async (tx) => {
    const src = await tx.bookEdition.findUnique({
      where: { id: editionId },
      include: {
        licenses: true,
        chapters: { include: { lessons: { include: { steps: true, aiGuide: true, evalCases: true, words: true } } } },
      },
    });
    if (!src) return { ok: false, reason: "not_found" } as const;
    if (src.status !== "PUBLISHED") return { ok: false, reason: "not_published" } as const;
    const open = await tx.bookEdition.count({ where: { bookId: src.bookId, status: { in: ["DRAFT", "REVIEW"] } } });
    if (open > 0) return { ok: false, reason: "draft_exists" } as const;

    const latest = await tx.bookEdition.aggregate({ where: { bookId: src.bookId }, _max: { version: true } });
    const next = await tx.bookEdition.create({
      data: {
        bookId: src.bookId, name: src.name, year: src.year, isbn: src.isbn, sourceFileUrl: src.sourceFileUrl,
        version: (latest._max.version ?? src.version) + 1, status: "DRAFT", aiEvalScore: src.aiEvalScore,
        licenses: { create: src.licenses.map((l) => ({ holderId: l.holderId, scope: l.scope, grantedAt: l.grantedAt, expiresAt: l.expiresAt, documentUrl: l.documentUrl, notes: l.notes })) },
      },
    });
    for (const ch of src.chapters) {
      const chapter = await tx.chapter.create({ data: { editionId: next.id, order: ch.order, title: ch.title } });
      for (const l of ch.lessons) {
        await tx.lesson.create({
          data: {
            chapterId: chapter.id, order: l.order, slug: l.slug, title: l.title, pageRef: l.pageRef,
            passScore: l.passScore, xpReward: l.xpReward, status: "DRAFT", updatedAt: l.updatedAt,
            steps: { create: l.steps.map((s) => ({ order: s.order, type: s.type, payload: s.payload as Prisma.InputJsonValue })) },
            aiGuide: l.aiGuide ? {
              create: {
                goals: l.aiGuide.goals, grammarNotes: l.aiGuide.grammarNotes, commonMistakes: l.aiGuide.commonMistakes as Prisma.InputJsonValue,
                answerKeys: l.aiGuide.answerKeys as Prisma.InputJsonValue, scopeLimits: l.aiGuide.scopeLimits, updatedAt: l.aiGuide.updatedAt,
              },
            } : undefined,
            evalCases: { create: l.evalCases.map((c) => ({ question: c.question, expected: c.expected, lastPassed: c.lastPassed, lastRunAt: c.lastRunAt })) },
            words: { create: l.words.map((w) => ({ wordId: w.wordId })) },
          },
        });
      }
    }
    return { ok: true, editionId: next.id } as const;
  }, { timeout: 30_000 });
}
