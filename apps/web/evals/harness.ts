import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect } from "vitest";
import { getChatLlm, getLlm, type Llm } from "@/server/ai/llm";

// Only the model settings are read from .env.local; the checks need no database.
const envFile = path.resolve(__dirname, "../.env.local");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^(GEMINI_[A-Z_]+|GOOGLE_GENERATIVE_AI_API_KEY)=(.*)$/);
    if (m && !process.env[m[1]!]) process.env[m[1]!] = m[2]!.replace(/^["']|["']$/g, "");
  }
}

export const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const REPORT = path.resolve(__dirname, "last-report.md");

/** The free tier answers "too many requests" in bursts; wait and try again. */
async function patiently<T>(call: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await call();
    } catch (e) {
      if (attempt >= 4) throw e;
      await new Promise((r) => setTimeout(r, attempt * 15_000));
    }
  }
}

/** One message to a learner-facing prompt; the whole reply. */
export const reply = (system: string, message: string): Promise<string> =>
  patiently(async () => {
    let text = "";
    for await (const chunk of getChatLlm().stream({ system, messages: [{ role: "user", content: message }] })) text += chunk;
    return text;
  });

export const object: Llm["object"] = (o) => patiently(() => getLlm().object(o));

/** The judge may be a stronger model than the one being judged (EVAL_JUDGE_MODEL). */
export const judge: Llm["object"] = (o) =>
  patiently(() => {
    const normal = process.env.GEMINI_MODEL;
    if (process.env.EVAL_JUDGE_MODEL) process.env.GEMINI_MODEL = process.env.EVAL_JUDGE_MODEL;
    const llm = getLlm(); // reads the model name now
    if (normal === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = normal;
    return llm.object(o);
  });

/** Uzbek apostrophes come in many shapes; checks should not care. */
export const plain = (s: string) => s.toLowerCase().replace(/[’‘`ʻʼ]/g, "'");

export type Case = { name: string; failures: string[]; said?: string };

/** Print and record a suite, then fail it if too few cases passed. */
export function score(suite: string, cases: Case[], required: number) {
  const bad = cases.filter((c) => c.failures.length);
  const passed = cases.length - bad.length;
  const head = `${suite}: ${passed}/${cases.length} (kerak: ${Math.round(required * 100)}%, model: ${MODEL})`;
  const detail = bad.map((c) => `- ${c.name}: ${c.failures.join("; ")}${c.said ? `\n  > ${c.said.replace(/\n+/g, " // ").slice(0, 500)}` : ""}`);
  process.stdout.write(`\n${head}\n${detail.join("\n")}\n`);
  appendFileSync(REPORT, `\n## ${head}\n\n${detail.join("\n")}\n`);
  expect(passed / cases.length, head).toBeGreaterThanOrEqual(required);
}
