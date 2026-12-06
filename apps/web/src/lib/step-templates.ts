import type { StepType } from "@tilchi/content-schema";

export const STEP_LABEL: Record<StepType, string> = {
  material: "Darslik materiali", explain: "Tushuntirish", vocab: "So‘zlar", grammar: "Grammatika",
  listen: "Tinglash", speak: "Gapirish", exercise: "Mashq", quiz: "Test",
};

const choice = { kind: "choice", prompt: "Savol matni", options: ["Variant A", "Variant B"], answer: [0] };

/** Starting payloads for new steps. Items-based ones are valid; audio ones need a file (band 5) and stay incomplete. */
export function starterPayload(type: StepType, wordIds: string[] = []): unknown {
  switch (type) {
    case "material": return { text: "", images: [] };
    case "explain": return { markdown: "Tushuntirish matni", offTextbook: false };
    case "vocab": return { wordIds };
    case "grammar": return { rule: "Qoida", examples: [] };
    case "listen": return { audioUrl: "", transcript: "", items: [] };
    case "speak": return { prompt: "", targetText: "" };
    case "exercise": return { item: choice };
    case "quiz": return { items: [choice] };
  }
}
