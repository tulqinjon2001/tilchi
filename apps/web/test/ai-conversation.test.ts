import { prisma } from "@tilchi/db";
import { describe, expect, it, vi } from "vitest";
import { conversationHistory, conversationTurn } from "@/server/ai/conversation";
import { hear } from "@/server/ai/hear";
import type { ChatLlm, Llm } from "@/server/ai/llm";
import { suggestWords } from "@/server/ai/words";
import { addManualCard, deleteManualCard } from "@/server/srs/manual";
import { makeWorld, type World } from "./fixtures";

const languageOf = async (w: World) =>
  (await prisma.languageLearner.findUniqueOrThrow({ where: { id: w.learner.id } })).languageCode;

function chat(text: string) {
  const stream = vi.fn(async function* (_o: { system: string; messages: { content: string }[] }) { yield text; });
  return { llm: { stream } as ChatLlm, stream };
}
async function drain(r: Awaited<ReturnType<typeof conversationTurn>>) {
  if (!r.ok) throw new Error(r.error);
  let out = "";
  for await (const c of r.data) out += c;
  return out;
}

describe("AI conversation", () => {
  it("keeps one saved conversation until a new one is asked for", async () => {
    const w = await makeWorld();
    const lang = await languageOf(w);
    const { llm, stream } = chat("Hi! How are you?");
    expect(await drain(await conversationTurn(w.profile.id, { lang, message: "Hello" }, llm))).toBe("Hi! How are you?");
    await drain(await conversationTurn(w.profile.id, { lang, message: "Fine" }, llm));
    const { system, messages } = stream.mock.calls[1]![0];
    expect(messages.map((m) => m.content)).toEqual(["Hello", "Hi! How are you?", "Fine"]);
    expect(system).toContain("L1");
    expect(system).not.toContain("L2"); // locked
    expect(system).not.toContain("world"); // the quiz key
    expect(await conversationHistory(w.profile.id, { lang })).toMatchObject({ data: { length: 4 } });

    await drain(await conversationTurn(w.profile.id, { lang, message: "Again", fresh: true }, llm));
    expect(await conversationHistory(w.profile.id, { lang })).toMatchObject({ data: [{ content: "Again" }, { role: "assistant" }] });
  });

  it("needs a started book in that language", async () => {
    const w = await makeWorld();
    const { llm } = chat("x");
    expect(await conversationTurn(w.profile.id, { lang: "nope", message: "Hi" }, llm)).toEqual({ ok: false, error: "not_allowed" });
    expect(await conversationHistory(w.profile.id, { lang: "nope" })).toEqual({ ok: false, error: "not_allowed" });
  });

  it("offers only new words and adds them as the learner's own", async () => {
    const w = await makeWorld();
    const lang = await languageOf(w);
    await prisma.language.update({ where: { code: lang }, data: { isActive: true } });
    const llm: Llm = {
      text: async () => "",
      object: async () => ({ words: [{ word: "A", translation: "have" }, { word: "river", translation: "daryo" }, { word: "River", translation: "daryo" }, { word: " ", translation: "x" }] }) as never,
    };
    // "a" is already one of the fixture's cards.
    expect(await suggestWords(w.profile.id, { lang, text: "A river." }, llm)).toEqual({ ok: true, data: [{ word: "river", translation: "daryo" }] });

    const added = await addManualCard(w.profile.id, { languageCode: lang, front: "river", back: "daryo", source: "ai" });
    if (!added.ok) throw new Error(added.error);
    expect((await prisma.userCard.findUniqueOrThrow({ where: { id: added.data.id } })).source).toBe("ai");
    expect(await addManualCard(w.profile.id, { languageCode: lang, front: "x1", back: "y", source: "lesson" })).toMatchObject({ ok: false });
    expect((await deleteManualCard(w.other.id, added.data.id)).ok).toBe(false);
    expect((await deleteManualCard(w.profile.id, added.data.id)).ok).toBe(true);
  });

  it("turns speech into text and refuses unknown formats", async () => {
    const audio = new Blob(["abc"], { type: "audio/webm;codecs=opus" });
    expect(await hear("en", audio, async () => " hello ")).toEqual({ ok: true, data: { text: "hello" } });
    expect(await hear("uz", audio, async () => "x")).toEqual({ ok: false, error: "invalid" });
    expect(await hear("en", new Blob(["a"], { type: "text/plain" }), async () => "x")).toEqual({ ok: false, error: "invalid" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await hear("en", audio, async () => { throw new Error("502"); })).toEqual({ ok: false, error: "stt_failed" });
    vi.restoreAllMocks();
  });
});
