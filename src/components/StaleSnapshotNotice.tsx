/**
 * Says that the room data on screen is from a week that has ended, or one that
 * has not started, wherever the app answers "is this room free" from it.
 *
 * It is not this week's data, so "free" and "occupied" describe that week rather than
 * the moment the student is reading. During the exam period that distinction
 * matters: a room can be listed free in the snapshot and booked for an exam
 * today. Say so instead of letting the old hours read as live availability.
 */
export default function StaleSnapshotNotice({
  weekStart,
  weekEnd,
  upcoming = false,
}: {
  weekStart?: string;
  weekEnd?: string;
  upcoming?: boolean;
}) {
  return (
    <div
      role="note"
      className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-start gap-3"
    >
      <i className="fa-solid fa-triangle-exclamation mt-0.5" aria-hidden="true" />
      <p className="leading-relaxed">
        <strong className="font-bold">
          {upcoming ? "Coming week" : "Historical snapshot"}
          {weekStart ? ` — week of ${weekStart}${weekEnd ? ` to ${weekEnd}` : ""}` : ""}.
        </strong>{" "}
        The published week {upcoming ? "has not started" : "has ended"}, so
        &ldquo;free&rdquo; and &ldquo;occupied&rdquo; describe that week, not right now. For a final
        exam, check ACORN or UofT&rsquo;s{" "}
        <a
          href="https://www.registrar.utoronto.ca/records-academics/registration-examinations/final-exams/"
          target="_blank"
          rel="noreferrer"
          className="underline font-semibold"
        >
          exam schedule
        </a>
        .
      </p>
    </div>
  );
}
