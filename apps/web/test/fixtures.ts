import { prisma } from "@tilchi/db";
import { PRIVACY_VERSION } from "../src/lib/privacy";

let n = 0;
const uniq = (p: string) => `${p}-${Date.now()}-${++n}`;

/**
 * A learner with one book of two lessons. Lesson 1 is unlocked, lesson 2 is locked
 * (server-only state). Lesson 1 has: an exercise (choice) step and a quiz step (2 items).
 */
export async function makeWorld() {
  const user = await prisma.user.create({ data: { name: "T", email: `${uniq("u")}@x.test`, consentVersion: PRIVACY_VERSION } });
  const profile = await prisma.profile.create({ data: { userId: user.id, name: "P", settings: {} } });
  const otherUser = await prisma.user.create({ data: { name: "O", email: `${uniq("o")}@x.test`, consentVersion: PRIVACY_VERSION } });
  const other = await prisma.profile.create({ data: { userId: otherUser.id, name: "Other", settings: {} } });

  const code = uniq("l").slice(0, 20);
  await prisma.language.create({ data: { code, name: "Test" } });
  const book = await prisma.book.create({
    data: { languageCode: code, slug: uniq("b"), title: "B", description: "d", levelFrom: "A0", levelTo: "A1" },
  });
  const edition = await prisma.bookEdition.create({ data: { bookId: book.id, name: "1" } });
  const chapter = await prisma.chapter.create({ data: { editionId: edition.id, order: 1, title: "C" } });

  const choice = { kind: "choice", prompt: "2+2?", options: ["3", "4"], answer: [1] };
  const fill = { kind: "fill", prompt: "Hello ___", answers: ["world"] };
  const lesson1 = await prisma.lesson.create({
    data: {
      chapterId: chapter.id, order: 1, slug: "l1", title: "L1", status: "PUBLISHED",
      steps: {
        create: [
          { order: 0, type: "material", payload: { text: "hi", images: [] } },
          { order: 1, type: "exercise", payload: { item: choice } },
          { order: 2, type: "quiz", payload: { items: [choice, fill] } },
        ],
      },
    },
    include: { steps: { orderBy: { order: "asc" } } },
  });
  const lesson2 = await prisma.lesson.create({
    data: {
      chapterId: chapter.id, order: 2, slug: "l2", title: "L2", status: "PUBLISHED",
      steps: { create: [{ order: 0, type: "exercise", payload: { item: choice } }] },
    },
    include: { steps: true },
  });

  const enrollment = await prisma.bookEnrollment.create({ data: { profileId: profile.id, editionId: edition.id } });
  const otherEnrollment = await prisma.bookEnrollment.create({ data: { profileId: other.id, editionId: edition.id } });
  const unlocked = new Date();
  const progress1 = await prisma.lessonProgress.create({ data: { enrollmentId: enrollment.id, lessonId: lesson1.id, unlockedAt: unlocked } });
  await prisma.lessonProgress.create({ data: { enrollmentId: enrollment.id, lessonId: lesson2.id } }); // locked
  await prisma.lessonProgress.create({ data: { enrollmentId: otherEnrollment.id, lessonId: lesson1.id, unlockedAt: unlocked } });

  const learner = await prisma.languageLearner.create({ data: { profileId: profile.id, languageCode: code } });
  const otherLearner = await prisma.languageLearner.create({ data: { profileId: other.id, languageCode: code } });
  const card = await prisma.userCard.create({ data: { learnerId: learner.id, customFront: "a", customBack: "b", source: "manual" } });
  const card2 = await prisma.userCard.create({ data: { learnerId: learner.id, customFront: "c", customBack: "d", source: "manual" } });
  const otherCard = await prisma.userCard.create({ data: { learnerId: otherLearner.id, customFront: "x", customBack: "y", source: "manual" } });

  return { user, profile, other, enrollment, otherEnrollment, lesson1, lesson2, progress1, learner, otherLearner, card, card2, otherCard };
}

export type World = Awaited<ReturnType<typeof makeWorld>>;

export const id = () => crypto.randomUUID();
export const iso = (d: Date | number) => new Date(d).toISOString();
