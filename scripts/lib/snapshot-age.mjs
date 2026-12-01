/**
 * How old each campus's committed room snapshot is, and what to tell the
 * repository when one is too old.
 *
 * Only the campuses behind UofT sign-on are watched: they are refreshed by a
 * task on a person's computer, so nothing else notices when it stops.
 */

export const ISSUE_TITLE = "Room snapshot is stale";
export const WATCHED_CAMPUSES = ["UTM", "UTSG"];
export const MAX_AGE_DAYS = 8;

/** The day number of an ISO date, or null when it is not a real one. */
function dayNumber(isoDate) {
  if (typeof isoDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const time = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== isoDate) return null;
  return time / 86_400_000;
}

/**
 * The watched campuses whose snapshot ended more than `MAX_AGE_DAYS` ago.
 *
 * A watched campus with no snapshot or no readable weekEnd throws: reporting
 * nothing stale would close the issue on a broken file.
 *
 * @param {{ campus: string, weekStart?: string, weekEnd?: string }[]} snapshots
 * @param {string} today ISO date
 */
export function staleSnapshots(snapshots, today) {
  const now = dayNumber(today);
  if (now === null) throw new Error(`not a real date: ${today}`);

  return WATCHED_CAMPUSES.flatMap((campus) => {
    const snapshot = snapshots.find((entry) => entry.campus === campus);
    const end = dayNumber(snapshot?.weekEnd);
    if (end === null) throw new Error(`no readable weekEnd for ${campus}`);
    const ageDays = now - end;
    return ageDays > MAX_AGE_DAYS
      ? [{ campus, weekStart: snapshot.weekStart, weekEnd: snapshot.weekEnd, ageDays }]
      : [];
  });
}

/** Records in the issue body which campuses it was last written for. */
const STALE_MARKER = /<!-- stale-campuses: ([A-Z,]+) -->/;

const campusList = (stale) => stale.map(({ campus }) => campus).join(",");

/** The body of the issue. */
export function staleReport(stale, today) {
  return [
    `As of ${today}, these room snapshots ended more than ${MAX_AGE_DAYS} days ago:`,
    "",
    ...stale.map(
      ({ campus, weekStart, weekEnd, ageDays }) =>
        `- **${campus}**: week of ${weekStart ?? "unknown"}, ended ${weekEnd} (${ageDays} days ago)`,
    ),
    "",
    "Fix: run `npm run data:weekly -- --push` and approve the Duo push. " +
      "If it fails, `~/uoft-classfinder-weekly.log` says why.",
    "",
    "This issue closes itself once the pushed snapshots are current.",
    "",
    `<!-- stale-campuses: ${campusList(stale)} -->`,
  ].join("\n");
}

/**
 * The comment to post when the stale campuses differ from the ones the open
 * issue's body records, or null when they are the same. A body that no longer
 * records them cannot be compared, so it also gives null.
 */
export function staleChangeComment(body, stale, today) {
  const before = STALE_MARKER.exec(body ?? "")?.[1];
  const after = campusList(stale);
  if (before === undefined || before === after) return null;
  const spaced = (list) => list.replaceAll(",", ", ");
  return (
    `As of ${today}, the stale campuses changed from ${spaced(before)} to ${spaced(after)}. ` +
    "The description has the current ages."
  );
}

/** The one thing to do about the issue, given what is stale and what is open. */
export function issueAction(staleCount, openIssue) {
  if (staleCount) return openIssue === null ? "create" : "update";
  return openIssue === null ? "none" : "close";
}
