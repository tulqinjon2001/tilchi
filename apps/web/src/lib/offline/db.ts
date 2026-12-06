import Dexie, { type Table } from "dexie";
import type { PullPayload, SyncOpInput } from "@/lib/sync/ops";

/** Local mirror rows reuse the server's pull shapes (ISO strings for dates). */
export type EnrollmentRow = PullPayload["enrollments"][number];
export type LessonProgressRow = PullPayload["lessonProgress"][number];
export type CardRow = PullPayload["cards"][number];
export type LearnerRow = PullPayload["learners"][number];
export type DailyStatRow = PullPayload["dailyStats"][number];

export interface OutboxRow {
  id: string; // = op id (UUID); also the idempotency key on the server
  type: SyncOpInput["type"];
  op: SyncOpInput;
  createdAt: number; // ms, orders the queue
  status: "pending" | "rejected";
  tries: number;
  reason?: string;
}

export interface AttemptRow {
  id: string; enrollmentId: string; lessonId: string; stepId: string; itemIndex: number; answer: unknown; createdAt: string;
}
export interface ReviewRow { id: string; cardId: string; rating: number; reviewedAt: string }
export interface MetaRow { key: string; value: unknown }

/** One database per profile, so family members never see each other's data. */
export class TilchiDb extends Dexie {
  enrollments!: Table<EnrollmentRow, string>;
  lessonProgress!: Table<LessonProgressRow, string>;
  cards!: Table<CardRow, string>;
  learners!: Table<LearnerRow, string>;
  dailyStats!: Table<DailyStatRow, [string, string]>;
  attempts!: Table<AttemptRow, string>;
  reviewLogs!: Table<ReviewRow, string>;
  outbox!: Table<OutboxRow, string>;
  meta!: Table<MetaRow, string>;

  constructor(profileId: string) {
    super(`tilchi-${profileId}`);
    this.version(1).stores({
      enrollments: "id",
      lessonProgress: "id, enrollmentId, &[enrollmentId+lessonId]",
      cards: "id, learnerId, due",
      learners: "id",
      dailyStats: "[learnerId+day]",
      attempts: "id, lessonId",
      reviewLogs: "id, cardId",
      outbox: "id, createdAt, status",
      meta: "key",
    });
  }
}

const open = new Map<string, TilchiDb>();
export function getDb(profileId: string): TilchiDb {
  let db = open.get(profileId);
  if (!db) open.set(profileId, (db = new TilchiDb(profileId)));
  return db;
}
