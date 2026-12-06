import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import type { z } from "zod";

/** The only thing the rest of the app knows about the model, so tests (and a later provider swap) stay easy. */
export interface Llm {
  text(o: { system: string; prompt: string }): Promise<string>;
  object<T>(o: { system: string; prompt: string; schema: z.ZodType<T> }): Promise<T>;
}

export class AiNotConfigured extends Error {
  constructor() { super("AI sozlanmagan: apps/web/.env.local fayliga GEMINI_API_KEY qo‘shing"); }
}

const TIMEOUT_MS = 90_000;

/** Gemini through the Vercel AI SDK. Server-only: the key never reaches the browser. */
export function getLlm(): Llm {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) throw new AiNotConfigured();
  const model = createGoogleGenerativeAI({ apiKey })(process.env.GEMINI_MODEL || "gemini-2.5-flash");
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
