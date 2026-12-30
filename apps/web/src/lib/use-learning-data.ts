"use client";
import { useEffect, useMemo, useState } from "react";
import { dayOf } from "@/lib/day";
import { warmOfflinePages } from "@/lib/offline/caches";
import { getDb, type EnrollmentRow, type LessonProgressRow } from "@/lib/offline/db";
import { syncOnce } from "@/lib/offline/sync";
import type { PullPayload } from "@/lib/sync/ops";
import { useLive } from "@/lib/use-live";

export type Achievements = PullPayload["achievements"];

/** The lesson to continue, with its number in the book; null when every open lesson is finished. */
function nextLesson(e: EnrollmentRow, progress: LessonProgressRow[]) {
  const lessons = (e.outline ?? []).flatMap((c) => c.lessons);
  const i = lessons.findIndex((l) => progress.some((p) => p.enrollmentId === e.id && p.lessonId === l.id && p.unlockedAt && !p.completedAt));
  return i < 0 ? null : { number: i + 1, title: lessons[i]!.title };
}

/** Everything the home and progress screens show, from the device database (offline too). */
export function useLearningData(profileId: string, lang: string) {
  const db = useMemo(() => getDb(profileId), [profileId]);
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    void syncOnce(db, profileId).catch(() => {}).finally(() => setSynced(true));
    void warmOfflinePages(lang);
  }, [db, profileId, lang]);

  const data = useLive(async () => {
    const learner = (await db.learners.toArray()).find((l) => l.languageCode === lang) ?? null;
    const today = dayOf(new Date());
    const enrollments = (await db.enrollments.toArray())
      .filter((e): e is EnrollmentRow & { book: NonNullable<EnrollmentRow["book"]> } => e.book?.languageCode === lang)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const progress = await db.lessonProgress.toArray();
    const books = enrollments.map((e) => ({
      editionId: e.editionId, title: e.book.title, coverUrl: e.book.coverUrl, total: e.lessons ?? 0,
      next: nextLesson(e, progress),
      done: progress.filter((p) => p.enrollmentId === e.id && p.completedAt).length,
      // Only chapters with a taken quiz, and only those lessons.
      results: (e.outline ?? []).flatMap((c) => {
        const lessons = c.lessons.flatMap((l) => {
          const p = progress.find((x) => x.enrollmentId === e.id && x.lessonId === l.id);
          return p?.bestScore == null ? [] : [{ id: l.id, title: l.title, score: p.bestScore, passed: !!p.completedAt }];
        });
        return lessons.length ? [{ title: c.title, lessons }] : [];
      }),
    }));
    return {
      learner,
      today,
      books,
      cards: learner ? await db.cards.where("learnerId").equals(learner.id).toArray() : [],
      stats: await db.dailyStats.toArray(),
      introducedToday: learner ? (((await db.meta.get(`new:${learner.id}:${today}`))?.value as string[] | undefined)?.length ?? 0) : 0,
      achievements: ((await db.meta.get("achievements"))?.value as Achievements | undefined) ?? { catalog: [], unlocked: [] },
    };
  }, [db, lang]);

  // Before the first sync of a new device there is nothing to show yet.
  return data && (data.learner || synced) ? data : undefined;
}
