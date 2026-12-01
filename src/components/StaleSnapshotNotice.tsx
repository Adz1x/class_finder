/**
 * Says that the room data on screen is from a week that has ended, wherever
 * the app answers "is this room free" from it.
 */
export default function StaleSnapshotNotice({ weekStart }: { weekStart?: string }) {
  return (
    <div
      role="note"
      className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-start gap-3"
    >
      <i className="fa-solid fa-triangle-exclamation mt-0.5" aria-hidden="true" />
      <p className="leading-relaxed">
        {weekStart ? (
          <strong className="font-bold">Snapshot from the week of {weekStart}. </strong>
        ) : null}
        The room data is from an older week, so hours may differ.
      </p>
    </div>
  );
}
