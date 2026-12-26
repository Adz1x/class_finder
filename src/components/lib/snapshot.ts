/**
 * Whether a campus's room snapshot describes this week, one that has ended, or
 * one that has not started.
 */

export type SnapshotWeek = "ended" | "current" | "upcoming";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The Monday of `now`'s week, plus `offset` days, as a local ISO date. */
function dayOfThisWeek(now: Date, offset: number): string {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7) + offset);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

/**
 * True when the snapshot's last day is before the Monday of the current week.
 *
 * Both sides are local calendar dates: `weekEnd` is an ISO date and `now` is
 * read on the student's clock, so `toISOString` (UTC) is never involved. A
 * snapshot of this week or a later one is not stale, and a missing or
 * unreadable date makes no claim either way.
 */
export function isStaleSnapshot(weekEnd: string | null | undefined, now: Date): boolean {
  if (!weekEnd || !ISO_DATE.test(weekEnd)) return false;
  // ISO dates of the same width sort as text.
  return weekEnd < dayOfThisWeek(now, 0);
}

/**
 * Where the snapshot's week sits against the current one. The weekly refresh
 * runs on a Sunday for the coming week, so its Monday is not today's.
 */
export function snapshotWeek(
  weekStart: string | null | undefined,
  weekEnd: string | null | undefined,
  now: Date,
): SnapshotWeek {
  if (isStaleSnapshot(weekEnd, now)) return "ended";
  if (weekStart && ISO_DATE.test(weekStart) && weekStart > dayOfThisWeek(now, 6)) {
    return "upcoming";
  }
  return "current";
}
