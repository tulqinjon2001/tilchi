/**
 * Learning days (streaks, daily stats) follow Tashkent time for everyone, so the client and
 * the server always agree on which day an action belongs to. Uzbekistan has no DST.
 */
const OFFSET_MS = 5 * 3600_000;

/** "YYYY-MM-DD" of the learning day containing this instant. */
export const dayOf = (at: Date): string => new Date(at.getTime() + OFFSET_MS).toISOString().slice(0, 10);

/** The day as stored in a Postgres `date` column. */
export const dayDate = (day: string): Date => new Date(`${day}T00:00:00.000Z`);

/** [from, to) instants of a learning day. */
export function dayBounds(day: string): { from: Date; to: Date } {
  const from = new Date(dayDate(day).getTime() - OFFSET_MS);
  return { from, to: new Date(from.getTime() + 864e5) };
}
