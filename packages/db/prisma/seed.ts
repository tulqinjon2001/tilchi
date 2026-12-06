import { PrismaClient, type CefrLevel, type Prisma } from "@prisma/client";
import { parsePrivatePayload, itemPrivate, type StepType } from "@tilchi/content-schema";
import { achievements } from "./seed/achievements";
import { en, ru, type LangSeed, type L } from "./seed/data";

const prisma = new PrismaClient();
const json = (v: unknown) => v as Prisma.InputJsonValue;

function stepsFor(l: L, wordIds: string[], first: boolean) {
  const s: { type: StepType; payload: unknown }[] = [
    { type: "material", payload: { text: l.material, pageRef: l.pageRef } },
    { type: "explain", payload: { markdown: l.explain } },
    { type: "vocab", payload: { wordIds } },
    { type: "grammar", payload: { rule: l.grammar, examples: [] } },
  ];
  if (first) {
    // Placeholder audio: real files are uploaded through the admin CMS (stage 1).
    s.push({ type: "listen", payload: { audioUrl: "/demo/audio/placeholder.mp3", transcript: l.material, items: [l.quiz[0]] } });
    s.push({ type: "speak", payload: { prompt: "Takrorlang", targetText: l.words[0]!.example ?? l.words[0]!.lemma } });
  }
  s.push({ type: "exercise", payload: { item: l.exercise } });
  s.push({ type: "quiz", payload: { items: l.quiz } });
  // Validates every payload against the content schema before writing.
  return s.map((x, i) => ({ order: i, type: x.type, payload: json(parsePrivatePayload(x.type, x.payload)) }));
}

async function seedLang(d: LangSeed) {
  await prisma.language.upsert({
    where: { code: d.code }, update: { isActive: true },
    create: { code: d.code, name: d.name, ttsVoice: d.ttsVoice, isActive: true },
  });

  if ((await prisma.book.count({ where: { slug: d.book.slug } })) > 0) {
    console.log(`[${d.code}] demo book exists, skipped`);
    return;
  }

  const holder = await prisma.rightsHolder.create({
    data: { name: d.holder.name, type: "ORGANIZATION", bio: d.holder.bio, websiteUrl: d.holder.websiteUrl, country: "UZ" },
  });
  const book = await prisma.book.create({
    data: {
      languageCode: d.code, ...d.book, levelFrom: d.book.levelFrom as CefrLevel, levelTo: d.book.levelTo as CefrLevel,
      status: "DRAFT", contributors: { create: [{ holderId: holder.id, role: "RIGHTS_HOLDER" }] },
    },
  });
  const edition = await prisma.bookEdition.create({ data: { bookId: book.id, name: "Demo 1-nashr", year: 2026 } });
  await prisma.contentLicense.create({
    data: { editionId: edition.id, holderId: holder.id, scope: "demo: matn, audio, AI", grantedAt: new Date(), expiresAt: new Date(Date.now() + 365 * 864e5), notes: "Demo seed, haqiqiy ruxsat emas" },
  });

  for (const [ci, c] of d.chapters.entries()) {
    const chapter = await prisma.chapter.create({ data: { editionId: edition.id, order: ci + 1, title: c.title } });
    for (const [li, l] of c.lessons.entries()) {
      const words = [];
      for (const w of l.words) {
        words.push(await prisma.word.upsert({
          where: { languageCode_lemma_pos: { languageCode: d.code, lemma: w.lemma, pos: w.pos } },
          update: {}, create: { languageCode: d.code, ...w },
        }));
      }
      await prisma.lesson.create({
        data: {
          chapterId: chapter.id, order: li + 1, slug: l.slug, title: l.title, pageRef: l.pageRef,
          words: { create: words.map((w) => ({ wordId: w.id })) },
          steps: { create: stepsFor(l, words.map((w) => w.id), ci === 0 && li === 0) },
        },
      });
    }
  }

  if ((await prisma.placementQuestion.count({ where: { languageCode: d.code } })) === 0) {
    await prisma.placementQuestion.createMany({
      data: d.placement.map((q) => ({
        languageCode: d.code, level: q.level as CefrLevel, skill: q.skill, payload: json(itemPrivate.parse(q.item)),
      })),
    });
  }
  console.log(`[${d.code}] seeded`);
}

async function main() {
  for (const a of achievements) {
    const [code, title, description, rule] = a;
    await prisma.achievement.upsert({ where: { code }, update: { title, description, rule: json(rule) }, create: { code, title, description, rule: json(rule) } });
  }
  await seedLang(en);
  await seedLang(ru);
  const c = {
    languages: await prisma.language.count(), books: await prisma.book.count(), lessons: await prisma.lesson.count(),
    steps: await prisma.lessonStep.count(), words: await prisma.word.count(), holders: await prisma.rightsHolder.count(),
    placement: await prisma.placementQuestion.count(), achievements: await prisma.achievement.count(),
  };
  console.log(c);
}

main().finally(() => prisma.$disconnect());
