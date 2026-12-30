import type { Prisma, PrismaClient } from "@prisma/client";
import { itemPrivate, parsePrivatePayload, type ItemPrivate, type StepType } from "@tilchi/content-schema";
import { chapters, type A1Lesson } from "./a1-data";

export const A1_SLUG = "rus-tili-a1";
const LANG = "ru";
const json = (v: unknown) => v as Prisma.InputJsonValue;

const STRESS = /([аеиоуыэюя])'/gi;
/** For text that is only read. */
const accented = (s: string) => s.replace(STRESS, "$1\u0301");
/** For everything that is spoken, compared with an answer or looked up. */
const plain = (s: string) => s.replace(STRESS, "$1");

/** Same order on every run, so that an import can be repeated and compared. */
function shuffled<T>(list: T[], seed: string): T[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0;
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((h / 2 ** 32) * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function choice(c: A1Lesson["choices"][number]): ItemPrivate {
  const all = c.options.map(plain);
  const options = shuffled(all, c.q);
  return itemPrivate.parse({ kind: "choice", prompt: plain(c.q), options, answer: [options.indexOf(all[0]!)] });
}

function order([ru, uz]: [string, string]): ItemPrivate {
  // The full stop would give the last word away.
  const answer = plain(ru).replace(/[.!?]+$/, "").split(" ");
  let tokens = shuffled(answer, ru);
  if (tokens.join(" ") === answer.join(" ")) tokens = [...answer.slice(1), answer[0]!];
  return itemPrivate.parse({ kind: "order", prompt: `Gap tuzing: ${uz}`, tokens, answer });
}

function match(l: A1Lesson): ItemPrivate {
  const pairs = shuffled(l.words, l.slug).slice(0, 5).map(([ru, uz]) => [plain(ru), plain(uz)] as const);
  const right = shuffled(pairs.map(([, uz]) => uz), l.title);
  return itemPrivate.parse({ kind: "match", prompt: "Juftini toping", left: pairs.map(([ru]) => ru), right, pairs: pairs.map(([, uz], i) => [i, right.indexOf(uz)]) });
}

const typed = ([uz, answers]: [string, string[]]): ItemPrivate =>
  itemPrivate.parse({ kind: "translate", prompt: `Ruschasini yozing: ${uz}`, direction: "uz-target", answers });

const letters = (s: string) => ` ${plain(s).toLowerCase().replace(/[^\p{L}-]+/gu, " ").trim()} `;

/** The dialogue line that uses the word, if there is one. */
function example(l: A1Lesson, lemma: string): string | null {
  const line = l.dialog.find(([, ru]) => letters(ru).includes(letters(lemma)) && letters(ru) !== letters(lemma));
  return line ? plain(line[1]) : null;
}

/** Up to three lines to say aloud. Names are left out: speech recognition spells them unpredictably. */
function speakLines(l: A1Lesson) {
  const names = new Set(chapters.flatMap((c) => c.lessons).flatMap((x) => x.dialog.map(([who]) => who.split(" ")[0]!)).map((n) => plain(n).toLowerCase()));
  return l.dialog.filter(([, ru]) => {
    const words = letters(ru).trim().split(" ");
    return words.length >= 3 && !words.some((w) => names.has(w));
  }).slice(0, 3);
}

export interface BuiltLesson {
  slug: string;
  title: string;
  words: { lemma: string; translation: string; pos: string; example: string | null }[];
  steps: (wordIds: string[]) => { type: StepType; payload: unknown }[];
  guide: { goals: string; grammarNotes: string; scopeLimits: string; commonMistakes: unknown; answerKeys: unknown };
}

export function buildLesson(l: A1Lesson, before: A1Lesson[]): BuiltLesson {
  const g = l.grammar;
  const exercises = [match(l), choice(l.choices[0]!), order(l.order[0]!), choice(l.choices[1]!)];
  const quiz = [...l.choices.slice(2).map(choice), ...l.order.slice(1).map(order), ...l.typed.map(typed)];
  const covered = [...before, l];
  return {
    slug: l.slug,
    title: l.title,
    words: l.words.map(([lemma, uz, pos]) => ({ lemma: plain(lemma), translation: plain(uz), pos, example: example(l, lemma) })),
    steps: (wordIds) => [
      { type: "material", payload: { text: l.dialog.map(([who, ru]) => accented(`${who}: ${ru}`)).join("\n") } },
      { type: "explain", payload: { markdown: `**Maqsad:** ${l.goal}.\n\n**Vaziyat:** ${l.place}.\n\n### Dialog tarjimasi\n${l.dialog.map(([, , uz]) => `- ${uz}`).join("\n")}` } },
      { type: "vocab", payload: { wordIds } },
      {
        type: "grammar",
        payload: {
          rule: accented(`### ${g.title}\n\n${g.explain}`),
          table: { head: ["Shakl", "Ma'nosi yoki misol"], rows: g.table.map((r) => r.map(accented)) },
          examples: g.examples.map(([ru, uz]) => ({ source: plain(ru), uz })),
        },
      },
      ...speakLines(l).map(([, ru, uz]) => ({ type: "speak" as const, payload: { prompt: `Tinglang va ruscha ayting: ${uz}`, targetText: plain(ru) } })),
      ...exercises.map((item) => ({ type: "exercise" as const, payload: { item } })),
      { type: "quiz", payload: { items: quiz } },
    ],
    guide: {
      goals: `${l.goal}.`,
      grammarNotes: plain(`${g.title}. ${g.explain}\n${g.table.map((r) => r.join(" — ")).join("\n")}`),
      scopeLimits: plain(`O'tilgan darslar: ${covered.map((x) => x.title).join(", ")}.\nO'tilgan grammatika: ${covered.map((x) => x.grammar.title).join("; ")}.\nO'tilgan so'zlar: ${[...new Set(covered.flatMap((x) => x.words.map(([w]) => w)))].join(", ")}.`),
      commonMistakes: l.choices.map((c) => ({ mistake: plain(`${c.q} ${c.options[1]}`), explanation: plain(c.why) })),
      answerKeys: [
        ...l.choices.map((c) => ({ question: plain(c.q), answers: [plain(c.options[0]!)], note: plain(c.why) })),
        ...l.order.map(([ru, uz]) => ({ question: uz, answers: [plain(ru)] })),
        ...l.typed.map(([uz, answers]) => ({ question: uz, answers })),
      ],
    },
  };
}

export function buildCourse(): { title: string; lessons: BuiltLesson[] }[] {
  const all = chapters.flatMap((c) => c.lessons);
  return chapters.map((c) => ({ title: c.title, lessons: c.lessons.map((l) => buildLesson(l, all.slice(0, all.indexOf(l)))) }));
}

/** Creates the course as a draft. Does nothing when the book is already there; words that exist keep their translation. */
export async function importA1(prisma: PrismaClient): Promise<{ created: boolean; lessons: number }> {
  const course = buildCourse();
  return prisma.$transaction(async (tx) => {
    if (await tx.book.findUnique({ where: { slug: A1_SLUG }, select: { id: true } })) return { created: false, lessons: 0 };
    await tx.language.upsert({ where: { code: LANG }, update: {}, create: { code: LANG, name: "Rus tili", ttsVoice: "ru-RU", isActive: true } });
    const book = await tx.book.create({
      data: {
        languageCode: LANG, slug: A1_SLUG, title: "Rus tili: A1", subtitle: "Nutqqa asoslangan boshlang'ich kurs",
        description: "O'zbek tilida so'zlashuvchilar uchun 12 ta dars: dialog, so'zlar, grammatika, gapirish va mashqlar.",
        levelFrom: "A0", levelTo: "A1", status: "DRAFT",
      },
    });
    const edition = await tx.bookEdition.create({ data: { bookId: book.id, name: "1-nashr", year: 2026 } });
    let lessons = 0;
    for (const [ci, c] of course.entries()) {
      const chapter = await tx.chapter.create({ data: { editionId: edition.id, order: ci + 1, title: c.title } });
      for (const [li, l] of c.lessons.entries()) {
        const wordIds: string[] = [];
        for (const w of l.words) {
          const { id } = await tx.word.upsert({
            where: { languageCode_lemma_pos: { languageCode: LANG, lemma: w.lemma, pos: w.pos } },
            update: {}, create: { languageCode: LANG, ...w }, select: { id: true },
          });
          wordIds.push(id);
        }
        await tx.lesson.create({
          data: {
            chapterId: chapter.id, order: li + 1, slug: l.slug, title: l.title,
            words: { create: wordIds.map((wordId) => ({ wordId })) },
            steps: { create: l.steps(wordIds).map((s, i) => ({ order: i, type: s.type, payload: json(parsePrivatePayload(s.type, s.payload)) })) },
            aiGuide: { create: { ...l.guide, commonMistakes: json(l.guide.commonMistakes), answerKeys: json(l.guide.answerKeys) } },
          },
        });
        lessons++;
      }
    }
    return { created: true, lessons };
  }, { timeout: 60_000 });
}
