import { describe, expect, it } from "vitest";
import { prisma } from "@tilchi/db";
import { chatHistory, chatTurn } from "@/server/ai/chat";
import type { ChatLlm, ChatMessage } from "@/server/ai/llm";
import { id, makeWorld } from "./fixtures";

function fake(chunks: string[], error?: Error) {
  const calls: { system: string; messages: ChatMessage[] }[] = [];
  const llm: ChatLlm = {
    async *stream(o) {
      calls.push(o);
      yield* chunks;
      if (error) throw error;
    },
  };
  return { llm, calls };
}

async function read(r: Awaited<ReturnType<typeof chatTurn>>) {
  if (!r.ok) throw new Error(r.error);
  let text = "";
  for await (const c of r.data) text += c;
  return text;
}

const at = (w: Awaited<ReturnType<typeof makeWorld>>, lessonId = w.lesson1.id) => ({ enrollmentId: w.enrollment.id, lessonId });

describe("lesson assistant", () => {
  it("streams a reply, keeps the conversation and sends it back next time", async () => {
    const w = await makeWorld();
    const { llm, calls } = fake(["Sa", "lom"]);
    expect(await read(await chatTurn(w.profile.id, { ...at(w), message: " Nega? " }, llm))).toBe("Salom");
    await read(await chatTurn(w.profile.id, { ...at(w), message: "Yana" }, llm));
    expect(calls[1]!.messages).toEqual([
      { role: "user", content: "Nega?" }, { role: "assistant", content: "Salom" }, { role: "user", content: "Yana" },
    ]);
    const history = await chatHistory(w.profile.id, at(w));
    expect(history.ok && history.data).toHaveLength(4);
    expect(await prisma.aiSession.count({ where: { enrollmentId: w.enrollment.id } })).toBe(1);
  });

  it("never puts answer keys or quiz questions into the prompt, but does tell it exercise mistakes", async () => {
    const w = await makeWorld();
    await prisma.lessonAiGuide.create({
      data: { lessonId: w.lesson1.id, goals: "G", grammarNotes: "N", scopeLimits: "S", commonMistakes: [], answerKeys: [{ question: "q", answers: ["SECRET-KEY"] }] },
    });
    await prisma.lessonStep.create({ data: { lessonId: w.lesson1.id, order: 20, type: "quiz", payload: { items: [{ kind: "fill", prompt: "QUIZ-ONLY ___", answers: ["QUIZ-ANSWER"] }] } } });
    await prisma.attemptLog.create({
      data: { id: id(), ...at(w), stepId: w.lesson1.steps[1]!.id, answer: { itemIndex: 0, kind: "choice", selected: [0] }, isCorrect: false, mistakeTags: [], createdAt: new Date() },
    });
    const { llm, calls } = fake(["ok"]);
    await read(await chatTurn(w.profile.id, { ...at(w), message: "?" }, llm));
    const { system } = calls[0]!;
    expect(system).not.toMatch(/SECRET-KEY|QUIZ-ONLY|QUIZ-ANSWER|to‘g‘ri:|javob:/);
    expect(system).toContain("2+2?");
    expect(system).toContain("o‘quvchi javobi: “3”");
  });

  it("refuses a locked lesson, another profile and a bad message without calling the model", async () => {
    const w = await makeWorld();
    const { llm, calls } = fake(["x"]);
    expect(await chatTurn(w.profile.id, { ...at(w, w.lesson2.id), message: "hi" }, llm)).toEqual({ ok: false, error: "not_allowed" });
    expect(await chatTurn(w.other.id, { ...at(w), message: "hi" }, llm)).toEqual({ ok: false, error: "not_allowed" });
    expect(await chatTurn(w.profile.id, { ...at(w), message: "   " }, llm)).toEqual({ ok: false, error: "invalid" });
    expect(await chatTurn(w.profile.id, { ...at(w), message: "a".repeat(1001) }, llm)).toEqual({ ok: false, error: "invalid" });
    expect(await chatHistory(w.other.id, at(w))).toEqual({ ok: false, error: "not_allowed" });
    expect(calls).toHaveLength(0);
  });

  it("drops a question that got no reply, keeps a partial one", async () => {
    const w = await makeWorld();
    await expect(read(await chatTurn(w.profile.id, { ...at(w), message: "a" }, fake([], new Error("503")).llm))).rejects.toThrow("503");
    expect((await chatHistory(w.profile.id, at(w)))).toEqual({ ok: true, data: [] });
    await expect(read(await chatTurn(w.profile.id, { ...at(w), message: "b" }, fake(["yarim"], new Error("cut")).llm))).rejects.toThrow("cut");
    expect(await chatHistory(w.profile.id, at(w))).toEqual({ ok: true, data: [{ role: "user", content: "b" }, { role: "assistant", content: "yarim" }] });
  });
});
