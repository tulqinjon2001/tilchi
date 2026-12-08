import { prisma } from "@tilchi/db";
import { z } from "zod";
import { fail, ok, parseInput, type Result } from "../admin/result";
import { messagesOf, replyInSession } from "./chat";
import type { ChatLlm, ChatMessage } from "./llm";
import { buildConversationSystem } from "./prompts";

const MODE = "conversation";
/** Enough of the learner's vocabulary to steer by, without sending the whole book. */
const WORDS = 80;
const LESSONS = 12;

const target = z.object({ lang: z.string().max(20) });
const turn = target.extend({ message: z.string().trim().min(1).max(1000), fresh: z.boolean().optional() });

/** Free conversation belongs to the book the learner started last in this language. */
export const conversationBook = (profileId: string, languageCode: string) =>
  prisma.bookEnrollment.findFirst({
    where: { profileId, edition: { book: { languageCode } } },
    orderBy: { startedAt: "desc" },
    select: { id: true, edition: { select: { book: { select: { language: { select: { name: true } } } } } } },
  });

const latestSession = (enrollmentId: string) =>
  prisma.aiSession.findFirst({ where: { enrollmentId, mode: MODE }, orderBy: { createdAt: "desc" }, select: { id: true } });

export async function conversationHistory(profileId: string, input: unknown): Promise<Result<ChatMessage[]>> {
  const p = parseInput(target, input);
  if (!p.ok) return fail("invalid");
  const book = await conversationBook(profileId, p.data.lang);
  if (!book) return fail("not_allowed");
  const session = await latestSession(book.id);
  return ok(session ? await messagesOf(session.id, 100) : []);
}

export async function conversationTurn(profileId: string, input: unknown, llm: ChatLlm): Promise<Result<AsyncGenerator<string>>> {
  const p = parseInput(turn, input);
  if (!p.ok) return fail("invalid");
  const { lang, message, fresh } = p.data;
  const book = await conversationBook(profileId, lang);
  if (!book) return fail("not_allowed");

  const learner = await prisma.languageLearner.findUnique({
    where: { profileId_languageCode: { profileId, languageCode: lang } }, select: { level: true },
  });
  // Only lessons the server has unlocked: their titles and words are what the learner has met.
  const met = await prisma.lessonProgress.findMany({
    where: { enrollmentId: book.id, unlockedAt: { not: null } },
    orderBy: { unlockedAt: "desc" }, take: LESSONS, select: { lessonId: true },
  });
  const lessons = await prisma.lesson.findMany({
    where: { id: { in: met.map((m) => m.lessonId) } },
    select: { title: true, words: { select: { word: { select: { lemma: true } } } } },
  });
  const system = buildConversationSystem({
    code: lang,
    language: book.edition.book.language.name,
    level: learner?.level ?? "A0",
    topics: lessons.map((l) => l.title),
    words: [...new Set(lessons.flatMap((l) => l.words.map((w) => w.word.lemma)))].slice(0, WORDS),
  });

  const session = (!fresh && (await latestSession(book.id)))
    || (await prisma.aiSession.create({ data: { enrollmentId: book.id, mode: MODE }, select: { id: true } }));
  return ok(await replyInSession(session.id, system, message, llm));
}
