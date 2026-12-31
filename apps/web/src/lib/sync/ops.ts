import { z } from "zod";
import { itemAnswer } from "@tilchi/content-schema";

/**
 * Operations a client may push. This is the whole write surface of /api/sync:
 * attempts, reviews, step position, daily stats and grammar drills. There is deliberately no
 * way to say "unlocked" or "completed" or to submit a grade: the server decides.
 */
const base = { id: z.string().uuid(), createdAt: z.string().datetime() };

export const attemptOp = z.object({
  ...base,
  type: z.literal("attempt"),
  enrollmentId: z.string().min(1),
  lessonId: z.string().min(1),
  stepId: z.string().min(1),
  itemIndex: z.number().int().min(0).max(200).default(0),
  /** Groups the answers of one quiz run; the quiz is scored when every item of a run is in. */
  runId: z.string().uuid().optional(),
  answer: itemAnswer,
});

export const stepOp = z.object({
  ...base,
  type: z.literal("step"),
  enrollmentId: z.string().min(1),
  lessonId: z.string().min(1),
  stepIndex: z.number().int().min(0).max(1000),
});

export const reviewOp = z.object({
  ...base,
  type: z.literal("review"),
  cardId: z.string().min(1),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  reviewedAt: z.string().datetime(),
});

/** Study time, applied once per op id. XP and review counts are computed by the server. */
export const dailyOp = z.object({
  ...base,
  type: z.literal("daily"),
  learnerId: z.string().min(1),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  minutes: z.number().int().min(0).max(1440).default(0),
});

/** A finished grammar drill: which generated questions were asked and what was answered. The server checks them again. */
const verbRef = z.object({
  k: z.literal("verb"), verb: z.string().max(40), tense: z.enum(["present", "past", "future"]),
  subject: z.number().int().min(0).max(100), ask: z.enum(["type", "choice", "pronoun"]),
});
const caseRef = z.object({
  k: z.literal("case"), noun: z.string().max(40), adj: z.string().max(40).optional(), case: z.enum(["nom", "gen", "dat", "acc", "ins", "prep"]),
  num: z.enum(["sg", "pl"]), sentence: z.number().int().min(0).max(100), ask: z.enum(["type", "choice", "which"]),
});
export const MAX_DRILL_QUESTIONS = 30;
export const drillOp = z.object({
  ...base,
  type: z.literal("drill"),
  learnerId: z.string().min(1),
  answers: z.array(z.object({ ref: z.discriminatedUnion("k", [verbRef, caseRef]), text: z.string().max(200) })).min(1).max(MAX_DRILL_QUESTIONS),
});

export const syncOp = z.discriminatedUnion("type", [attemptOp, stepOp, reviewOp, dailyOp, drillOp]);
export type SyncOp = z.infer<typeof syncOp>;
export type SyncOpInput = z.input<typeof syncOp>;

export const MAX_OPS_PER_REQUEST = 100;

export const syncRequest = z.object({
  profileId: z.string().min(1),
  ops: z.array(z.unknown()).max(MAX_OPS_PER_REQUEST).default([]),
  since: z.string().datetime().nullish(),
});

export interface OpResult {
  id: string;
  status: "applied" | "duplicate" | "rejected";
  reason?: string;
  /** Attempt on an exercise or listening item. */
  correct?: boolean;
  /** Present once every item of a quiz run has been answered. */
  quiz?: { runId: string; score: number; passed: boolean; correct: boolean[] };
}

/** Server -> client snapshot. Dates are ISO strings. */
export interface PullPayload {
  cursor: string;
  enrollments: {
    id: string; editionId: string; startedAt: string; completedAt: string | null;
    book?: { title: string; slug: string; languageCode: string; coverUrl?: string | null };
    lessons?: number; // published lessons in the edition
    outline?: { title: string; lessons: { id: string; title: string }[] }[];
  }[];
  achievements: {
    catalog: { code: string; title: string; description: string }[];
    unlocked: { learnerId: string; code: string; unlockedAt: string }[];
  };
  lessonProgress: {
    id: string; enrollmentId: string; lessonId: string; stepIndex: number;
    unlockedAt: string | null; completedAt: string | null; bestScore: number | null; updatedAt: string;
  }[];
  cards: {
    id: string; learnerId: string; wordId: string | null; customFront: string | null; customBack: string | null;
    word?: { lemma: string; translation: string; example: string | null; audioUrl: string | null } | null;
    source: string; state: number; stability: number; difficulty: number; due: string; reps: number;
    lapses: number; lastReview: string | null; updatedAt: string;
  }[];
  /** Every card that still exists: the device drops the rest (removed on another device). */
  cardIds: string[];
  learners: { id: string; languageCode: string; level: string; xpTotal: number; streakDays: number; streakFreeze: number; placed?: boolean }[];
  dailyStats: { learnerId: string; day: string; xp: number; cardsReviewed: number; minutes: number }[];
}

export interface SyncResponse {
  results: OpResult[];
  pull: PullPayload;
}
