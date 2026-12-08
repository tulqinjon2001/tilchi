import { prisma } from "@tilchi/db";
import { z } from "zod";
import { fail, ok, parseInput, type Result } from "../admin/result";
import { loadLessonContext } from "./context";
import type { ChatLlm, ChatMessage } from "./llm";
import { buildTutorSystem, learnerSection } from "./prompts";
import { recentMistakes } from "./mistakes";

/** How much of the conversation the model sees again. */
const HISTORY = 12;
const MODE = "assistant";

export const chatTarget = z.object({ enrollmentId: z.string().max(64), lessonId: z.string().max(64) });
const chatInput = chatTarget.extend({ message: z.string().trim().min(1).max(1000) });

/** The learner may talk about a lesson only after the server has unlocked it for them. */
export async function unlockedLesson(profileId: string, enrollmentId: string, lessonId: string) {
  return prisma.lessonProgress.findFirst({
    where: { enrollmentId, lessonId, unlockedAt: { not: null }, enrollment: { profileId } },
    select: { enrollment: { select: { profileId: true, edition: { select: { book: { select: { languageCode: true } } } } } } },
  });
}

const latestSession = (enrollmentId: string, lessonId: string) =>
  prisma.aiSession.findFirst({ where: { enrollmentId, lessonId, mode: MODE }, orderBy: { createdAt: "desc" }, select: { id: true } });

export const messagesOf = async (sessionId: string, take: number): Promise<ChatMessage[]> => {
  const rows = await prisma.aiMessage.findMany({
    where: { sessionId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take, select: { role: true, content: true },
  });
  return rows.reverse().map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content }));
};

export async function chatHistory(profileId: string, input: unknown): Promise<Result<ChatMessage[]>> {
  const p = parseInput(chatTarget, input);
  if (!p.ok) return fail("invalid");
  if (!(await unlockedLesson(profileId, p.data.enrollmentId, p.data.lessonId))) return fail("not_allowed");
  const session = await latestSession(p.data.enrollmentId, p.data.lessonId);
  return ok(session ? await messagesOf(session.id, 100) : []);
}

/** One question to the lesson assistant. */
export async function chatTurn(profileId: string, input: unknown, llm: ChatLlm): Promise<Result<AsyncGenerator<string>>> {
  const p = parseInput(chatInput, input);
  if (!p.ok) return fail("invalid");
  const { enrollmentId, lessonId, message } = p.data;
  const progress = await unlockedLesson(profileId, enrollmentId, lessonId);
  const context = progress && (await loadLessonContext(lessonId));
  if (!progress || !context) return fail("not_allowed");

  const learner = await prisma.languageLearner.findUnique({
    where: { profileId_languageCode: { profileId, languageCode: progress.enrollment.edition.book.languageCode } },
    select: { level: true },
  });
  const system = [buildTutorSystem(context), learnerSection(learner?.level ?? "A0", await recentMistakes(enrollmentId, lessonId))].join("\n\n");

  const session = (await latestSession(enrollmentId, lessonId))
    ?? (await prisma.aiSession.create({ data: { enrollmentId, lessonId, mode: MODE }, select: { id: true } }));
  return ok(await replyInSession(session.id, system, message, llm));
}

/**
 * Add a message to a conversation and answer it. The reply is yielded as it arrives and saved when
 * the stream ends (also when the learner leaves midway). A message that got no reply is not kept.
 */
export async function replyInSession(sessionId: string, system: string, message: string, llm: ChatLlm): Promise<AsyncGenerator<string>> {
  const history = await messagesOf(sessionId, HISTORY);
  const question = await prisma.aiMessage.create({ data: { sessionId, role: "user", content: message }, select: { id: true } });

  async function* reply() {
    let text = "";
    try {
      for await (const chunk of llm.stream({ system, messages: [...history, { role: "user", content: message }] })) {
        text += chunk;
        yield chunk;
      }
    } finally {
      if (text) await prisma.aiMessage.create({ data: { sessionId, role: "assistant", content: text } });
      else await prisma.aiMessage.delete({ where: { id: question.id } });
    }
  }
  return reply();
}
