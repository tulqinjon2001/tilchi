import { prisma, type Prisma } from "@tilchi/db";
import { dayBounds, dayDate, dayOf } from "@/lib/day";
import { limitOf, type Usage } from "../ai/limit";

/**
 * Numbers for the admin panel. Counts only: no names, phones, answers or chat text leave the database.
 * Staff accounts are left out, so the team trying the app does not look like learners.
 */
const learnerUser = { role: "USER" } satisfies Prisma.UserWhereInput;
const learnerProfile = { user: learnerUser } satisfies Prisma.ProfileWhereInput;
const learnerEnrollment = { profile: learnerProfile } satisfies Prisma.BookEnrollmentWhereInput;

export const AI_KINDS: Usage[] = ["message", "practice", "voice", "tagging"];

export type Stats = {
  accounts: number;
  profiles: number;
  newProfiles: number;
  activeToday: number;
  activeInPeriod: number;
  /** Oldest first, every day of the period, quiet ones included. */
  daily: { day: string; active: number; minutes: number; cards: number }[];
  completedInPeriod: number;
  answers: { total: number; correct: number };
  /** Since the beginning, in book order. */
  lessons: { id: string; book: string; title: string; opened: number; started: number; completed: number; avgScore: number | null }[];
  ai: { kind: Usage; inPeriod: number; today: number; atLimitToday: number }[];
  aiAccounts: number;
};

const LESSON_ROWS = 100;

export async function getStats(days: number, now = new Date()): Promise<Stats> {
  const today = dayOf(now);
  const list = Array.from({ length: days }, (_, i) => dayOf(new Date(now.getTime() - (days - 1 - i) * 864e5)));
  const first = list[0]!;
  const window = { gte: dayBounds(first).from, lt: dayBounds(today).to };

  const [accounts, profiles, newProfiles, activity, completedInPeriod, answers, correct] = await Promise.all([
    prisma.user.count({ where: learnerUser }),
    prisma.profile.count({ where: learnerProfile }),
    prisma.profile.count({ where: { ...learnerProfile, createdAt: window } }),
    prisma.dailyStat.findMany({
      where: { day: { gte: dayDate(first), lte: dayDate(today) }, learner: { profile: learnerProfile } },
      select: { day: true, minutes: true, cardsReviewed: true, learner: { select: { profileId: true } } },
    }),
    prisma.lessonProgress.count({ where: { completedAt: window, enrollment: learnerEnrollment } }),
    prisma.attemptLog.count({ where: { createdAt: window, isCorrect: { not: null }, enrollment: learnerEnrollment } }),
    prisma.attemptLog.count({ where: { createdAt: window, isCorrect: true, enrollment: learnerEnrollment } }),
  ]);

  // One person learning two languages on one day is one active learner.
  const perDay = new Map(list.map((d) => [d, { profiles: new Set<string>(), minutes: 0, cards: 0 }]));
  const everyone = new Set<string>();
  for (const row of activity) {
    const bucket = perDay.get(row.day.toISOString().slice(0, 10));
    if (!bucket) continue;
    bucket.profiles.add(row.learner.profileId);
    bucket.minutes += row.minutes;
    bucket.cards += row.cardsReviewed;
    everyone.add(row.learner.profileId);
  }
  const daily = list.map((day) => {
    const b = perDay.get(day)!;
    return { day, active: b.profiles.size, minutes: b.minutes, cards: b.cards };
  });

  return {
    accounts,
    profiles,
    newProfiles,
    activeToday: daily.at(-1)!.active,
    activeInPeriod: everyone.size,
    daily,
    completedInPeriod,
    answers: { total: answers, correct },
    lessons: await lessonRows(),
    ...(await aiUsage(list, today)),
  };
}

async function lessonRows(): Promise<Stats["lessons"]> {
  const count = (extra: Prisma.LessonProgressWhereInput) =>
    prisma.lessonProgress.groupBy({ by: ["lessonId"], where: { ...extra, enrollment: learnerEnrollment }, _count: { _all: true } });
  const [opened, started, completed, scores] = await Promise.all([
    count({ unlockedAt: { not: null } }),
    count({ OR: [{ stepIndex: { gt: 0 } }, { bestScore: { not: null } }, { completedAt: { not: null } }] }),
    count({ completedAt: { not: null } }),
    prisma.lessonProgress.groupBy({ by: ["lessonId"], where: { bestScore: { not: null }, enrollment: learnerEnrollment }, _avg: { bestScore: true } }),
  ]);
  const by = (rows: { lessonId: string; _count: { _all: number } }[]) => new Map(rows.map((r) => [r.lessonId, r._count._all]));
  const [o, s, c] = [by(opened), by(started), by(completed)];
  const avg = new Map(scores.map((r) => [r.lessonId, r._avg.bestScore]));
  const ids = [...o.keys()].sort((a, b) => o.get(b)! - o.get(a)!).slice(0, LESSON_ROWS);
  const lessons = await prisma.lesson.findMany({
    where: { id: { in: ids } },
    select: { id: true, title: true, order: true, chapter: { select: { order: true, edition: { select: { book: { select: { title: true } } } } } } },
  });
  return lessons
    .sort((a, b) =>
      a.chapter.edition.book.title.localeCompare(b.chapter.edition.book.title) || a.chapter.order - b.chapter.order || a.order - b.order)
    .map((l) => ({
      id: l.id, book: l.chapter.edition.book.title, title: l.title,
      opened: o.get(l.id) ?? 0, started: s.get(l.id) ?? 0, completed: c.get(l.id) ?? 0, avgScore: avg.get(l.id) ?? null,
    }));
}

async function aiUsage(list: string[], today: string): Promise<Pick<Stats, "ai" | "aiAccounts">> {
  const rows = await prisma.aiUsage.findMany({
    where: { day: { gte: list[0]!, lte: today }, count: { gt: 0 }, user: learnerUser },
    select: { userId: true, day: true, kind: true, count: true },
  });
  const ai = AI_KINDS.map((kind) => {
    const own = rows.filter((r) => r.kind === kind);
    const now = own.filter((r) => r.day === today);
    return {
      kind,
      inPeriod: own.reduce((n, r) => n + r.count, 0),
      today: now.reduce((n, r) => n + r.count, 0),
      atLimitToday: now.filter((r) => r.count >= limitOf(kind)).length,
    };
  });
  return { ai, aiAccounts: new Set(rows.map((r) => r.userId)).size };
}
