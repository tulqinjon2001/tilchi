import { z } from "zod";

export const GOAL_CHOICES = [5, 10, 15, 20, 30, 45, 60] as const;
export const NEW_WORD_CHOICES = [0, 5, 10, 15, 20, 30] as const;

export const settingsSchema = z.object({
  dailyGoalMinutes: z.coerce.number().int().refine((n) => (GOAL_CHOICES as readonly number[]).includes(n)),
  newWordsPerDay: z.coerce.number().int().refine((n) => (NEW_WORD_CHOICES as readonly number[]).includes(n)),
  autoPronounce: z.boolean(),
});
export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = { dailyGoalMinutes: 10, newWordsPerDay: 10, autoPronounce: true };

/** Profile.settings is free-form JSON: take each known value if valid, else its default. */
export function readSettings(raw: unknown): Settings {
  const o = (raw ?? {}) as Record<string, unknown>;
  const pick = <K extends keyof Settings>(k: K): Settings[K] => {
    const r = settingsSchema.shape[k].safeParse(o[k]);
    return o[k] !== undefined && o[k] !== null && r.success ? (r.data as Settings[K]) : DEFAULT_SETTINGS[k];
  };
  return { dailyGoalMinutes: pick("dailyGoalMinutes"), newWordsPerDay: pick("newWordsPerDay"), autoPronounce: pick("autoPronounce") };
}
