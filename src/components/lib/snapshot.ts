/**
 * Whether a campus's room snapshot describes a week that has already ended.
 */

/**
 * True when the snapshot's last day is before the Monday of the current week.
 *
 * Both sides are local calendar dates: `weekEnd` is an ISO date and `now` is
 * read on the student's clock, so `toISOString` (UTC) is never involved. A
 * snapshot of this week or a later one is not stale, and a missing or
 * unreadable date makes no claim either way.
 */
export function isStaleSnapshot(weekEnd: string | null | undefined, now: Date): boolean {
  if (!weekEnd || !/^\d{4}-\d{2}-\d{2}$/.test(weekEnd)) return false;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const pad = (value: number) => String(value).padStart(2, "0");
  const weekBegins = `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
  // ISO dates of the same width sort as text.
  return weekEnd < weekBegins;
}
