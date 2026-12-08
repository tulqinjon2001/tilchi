import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output, streamText } from "ai";
import type { z } from "zod";

/** The only thing the rest of the app knows about the model, so tests (and a later provider swap) stay easy. */
export interface Llm {
  text(o: { system: string; prompt: string }): Promise<string>;
  /** `file` is a PDF the model reads together with the prompt (textbook pages). */
  object<T>(o: { system: string; prompt: string; schema: z.ZodType<T>; file?: Uint8Array }): Promise<T>;
}

export class AiNotConfigured extends Error {
  constructor() { super("AI sozlanmagan: apps/web/.env.local fayliga GEMINI_API_KEY qo‘shing"); }
}

export type ChatMessage = { role: "user" | "assistant"; content: string };

/** A conversation turn, arriving piece by piece (the learner-facing side). */
export interface ChatLlm {
  stream(o: { system: string; messages: ChatMessage[] }): AsyncIterable<string>;
}

const TIMEOUT_MS = 90_000;
/** Reading pages and writing a whole lesson takes much longer than a chat reply. */
const FILE_TIMEOUT_MS = 240_000;
/** Keeps one runaway reply from costing much. */
const MAX_REPLY_TOKENS = 1500;

function geminiModel(name = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite") {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) throw new AiNotConfigured();
  return createGoogleGenerativeAI({ apiKey })(name);
}

export function getChatLlm(): ChatLlm {
  const model = geminiModel();
  return {
    async *stream({ system, messages }) {
      const r = streamText({ model, system, messages, maxOutputTokens: MAX_REPLY_TOKENS, abortSignal: AbortSignal.timeout(TIMEOUT_MS), onError: () => {} });
      // The text-only stream swallows errors, so read the full one.
      for await (const part of r.fullStream) {
        if (part.type === "error") throw part.error;
        if (part.type === "text-delta") yield part.text;
      }
    },
  };
}

/** Gemini through the Vercel AI SDK. Server-only: the key never reaches the browser. */
export function getLlm(): Llm {
  const model = geminiModel();
  return {
    async text({ system, prompt }) {
      const r = await generateText({ model, system, prompt, abortSignal: AbortSignal.timeout(TIMEOUT_MS) });
      return r.text;
    },
    async object({ system, prompt, schema, file }) {
      const output = Output.object({ schema });
      const r = file
        ? await generateText({
            // Book import uses a stronger model than chat: the small one mistranslated words into Uzbek.
            model: geminiModel(process.env.GEMINI_IMPORT_MODEL || "gemini-3.5-flash"),
            system,
            messages: [{ role: "user", content: [{ type: "file", data: file, mediaType: "application/pdf" }, { type: "text", text: prompt }] }],
            output,
            abortSignal: AbortSignal.timeout(FILE_TIMEOUT_MS),
          })
        : await generateText({ model, system, prompt, output, abortSignal: AbortSignal.timeout(TIMEOUT_MS) });
      return r.output as never;
    },
  };
}
