import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output, streamText } from "ai";
import type { z } from "zod";

/** The only thing the rest of the app knows about the model, so tests (and a later provider swap) stay easy. */
export interface Llm {
  text(o: { system: string; prompt: string }): Promise<string>;
  object<T>(o: { system: string; prompt: string; schema: z.ZodType<T> }): Promise<T>;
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
/** Keeps one runaway reply from costing much. */
const MAX_REPLY_TOKENS = 1500;

function geminiModel() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) throw new AiNotConfigured();
  return createGoogleGenerativeAI({ apiKey })(process.env.GEMINI_MODEL || "gemini-3.5-flash-lite");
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
    async object({ system, prompt, schema }) {
      const r = await generateText({ model, system, prompt, output: Output.object({ schema }), abortSignal: AbortSignal.timeout(TIMEOUT_MS) });
      return r.output as never;
    },
  };
}
