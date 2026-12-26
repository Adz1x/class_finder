"use client";

import { useId, useLayoutEffect, useMemo, useState } from "react";
import StaleSnapshotNotice from "./StaleSnapshotNotice";
import { snapshotWeek } from "@/components/lib/snapshot";
import { format12Hour, minutesToTime, torontoNow } from "@/components/lib/schedule";
import {
  cellState,
  coveredDays,
  dayName,
  hourColumns,
  isoDateOf,
  roomsFreeOnDay,
  shortHour,
  weekdayOfNow,
  type CellState,
} from "@/components/lib/day-calendar";
import type { Dataset, Room } from "@/components/lib/types";

interface DayCalendarProps {
  data: Dataset;
  campusName: string;
  onOpenRoom: (room: string) => void;
}

/**
 * The day calendar: every room the campus publishes, against every hour the
 * snapshot publishes, on the day the student picks.
 *
 * It is the one question the list view cannot answer at a glance - "which
 * rooms are empty tomorrow" - so it answers it as one grid instead of as a
 * card per room. A cell is only ever one of three things: free, booked, or
 * not published. The last is not free.
 */

const CELL_STYLES: Record<CellState, string> = {
  free: "bg-emerald-500/70 border-emerald-400/40",
  busy: "bg-rose-500/25 border-rose-500/30",
  unpublished: "bg-slate-800/60 border-slate-800/40",
};

/** How many free-room chips show before the rest sit behind a toggle. */
const MAX_FREE_CHIPS = 12;

/** The rooms, grouped: building first, so the eye reads it like a directory. */
function sortForGrid(rooms: Room[]): Room[] {
  return [...rooms].sort((a, b) => {
    if (a.building !== b.building) return a.building.localeCompare(b.building);
    return a.room.localeCompare(b.room, undefined, { numeric: true });
  });
}

export default function DayCalendar({ data, campusName, onOpenRoom }: DayCalendarProps) {
  const rooms = useMemo(() => sortForGrid(data.rooms), [data.rooms]);
  const days = useMemo(() => coveredDays(rooms), [rooms]);
  const hours = useMemo(() => hourColumns(rooms), [rooms]);

  // The day the student is on. Today when the snapshot covers its weekday;
  // the first covered day otherwise. Occupancy is keyed by weekday, so the
  // grid answers "which rooms are free on a Monday", not a calendar date -
  // the date shown is attached from the snapshot's week start.
  const [pickedDay, setPickedDay] = useState<number | null>(null);

  // Read the clock into state on mount. useLayoutEffect avoids hydration
  // mismatch with the prerendered markup.
  const [now, setNow] = useState<Date | null>(null);
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the clock is only safe to read after mount
    setNow(torontoNow());
  }, []);
  const today = now ? weekdayOfNow(now) : null;

  const [showAllFree, setShowAllFree] = useState(false);
  const freeListId = useId();

  // A day picked on another campus may not be published here; fall back to a
  // day this campus actually has.
  const activeDay =
    pickedDay != null && days.includes(pickedDay)
      ? pickedDay
      : today != null && days.includes(today)
        ? today
        : days[0];

  const freeRooms = useMemo(
    () => roomsFreeOnDay(rooms, activeDay),
    [rooms, activeDay],
  );

  // A campus that has loaded with no rooms publishes no occupancy at all.
  if (!rooms.length) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-8 text-center">
        <p className="text-sm font-bold text-slate-200">
          No classroom occupancy is published for {campusName}
        </p>
        <p className="text-xs text-slate-400 mt-2 max-w-md mx-auto">
          The University does not publish room-by-room occupancy for this
          campus, so there is no grid to draw. The classroom inventory and
          class times are in the list.
        </p>
      </div>
    );
  }

  const weekStart = data.availability?.weekStart ?? "";
  const weekEnd = data.availability?.weekEnd ?? "";
  const dayDate = weekStart ? isoDateOf(weekStart, activeDay) : "";
  // A snapshot from a week that has ended is named as that, not dated as if
  // the grid were about a day the student could still walk into.
  const week = now ? snapshotWeek(weekStart, weekEnd, now) : "current";
  const shownFreeRooms = showAllFree ? freeRooms : freeRooms.slice(0, MAX_FREE_CHIPS);

  const cellsFor = (room: Room) =>
    hours.map((hour) => cellState(room, activeDay, hour));

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-bold text-white">
            Day calendar · {dayName(activeDay)}
            {week === "ended" ? (
              <span className="ml-2 text-xs font-medium text-amber-300">
                Last published week of {weekStart}
              </span>
            ) : dayDate ? (
              <span className="ml-2 text-xs font-medium text-slate-400">
                {dayDate}
              </span>
            ) : null}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {freeRooms.length} of {rooms.length} rooms have at least one free
            hour this day. Free means the source shows no booking for that hour.
            Hours the source does not cover show as not published, never as free.
          </p>
        </div>

        <div
          role="group"
          aria-label="Pick the day"
          className="inline-flex rounded-xl bg-slate-950/70 p-1 border border-white/15"
        >
          {days.map((coveredDay) => (
            <button
              key={coveredDay}
              type="button"
              onClick={() => setPickedDay(coveredDay)}
              aria-pressed={coveredDay === activeDay}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                coveredDay === activeDay
                  ? "font-bold bg-blue-600 text-white shadow"
                  : "font-semibold text-slate-300 hover:text-white"
              }`}
            >
              {dayName(coveredDay).slice(0, 3)}
            </button>
          ))}
        </div>
      </div>

      {week !== "current" ? (
        <StaleSnapshotNotice
          weekStart={weekStart}
          weekEnd={weekEnd}
          upcoming={week === "upcoming"}
        />
      ) : null}

      {freeRooms.length ? (
        <div id={freeListId} className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-emerald-300/90">
            Free at some point:
          </span>
          {shownFreeRooms.map((room) => (
            <button
              key={room.room}
              type="button"
              onClick={() => onOpenRoom(room.room)}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
            >
              {room.room}
            </button>
          ))}
          {freeRooms.length > MAX_FREE_CHIPS ? (
            <button
              type="button"
              onClick={() => setShowAllFree((shown) => !shown)}
              aria-expanded={showAllFree}
              aria-controls={freeListId}
              className="px-2 py-1 text-xs font-semibold text-blue-400 hover:text-blue-300"
            >
              {showAllFree ? "Show fewer" : `Show all ${freeRooms.length}`}
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/40 shadow-md overflow-x-auto">
        <table
          className="w-full border-collapse text-[11px]"
          aria-label={`Rooms at ${campusName}, day by hour`}
        >
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-10 bg-slate-900 px-3 py-2 text-left font-semibold text-slate-300 border-b border-slate-800 min-w-[8rem]"
              >
                Room
              </th>
              {hours.map((hour) => (
                <th
                  key={hour}
                  scope="col"
                  aria-label={`${format12Hour(minutesToTime(hour * 60))} to ${format12Hour(minutesToTime((hour + 1) * 60))}`}
                  className="px-1 py-2 font-medium text-slate-400 border-b border-slate-800 w-7 min-w-7 text-center"
                >
                  {shortHour(hour)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rooms.map((room) => {
              const cells = cellsFor(room);
              const freeCount = cells.filter((c) => c === "free").length;
              const publishedCount = cells.filter((c) => c !== "unpublished").length;
              return (
                <tr key={room.room} className="group">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 bg-slate-900 px-3 py-1.5 text-left font-semibold text-slate-200 border-b border-slate-800/70 group-hover:bg-slate-800/80 cursor-pointer"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenRoom(room.room)}
                      className="w-full text-left hover:text-blue-400 transition"
                      aria-label={`${room.room}, ${room.building}: open the weekly timetable`}
                    >
                      {room.room}
                      <span className="block text-[10px] font-normal text-slate-500">
                        {room.capacity ? `${room.building} · ${room.capacity}` : room.building}
                      </span>
                      {freeCount ? (
                        <span className="block text-[10px] font-semibold text-emerald-400">
                          {freeCount} free hour{freeCount === 1 ? "" : "s"}
                        </span>
                      ) : publishedCount ? (
                        <span className="block text-[10px] font-semibold text-rose-400/80">
                          Booked all day
                        </span>
                      ) : (
                        <span className="block text-[10px] font-semibold text-slate-500">
                          Not published
                        </span>
                      )}
                    </button>
                  </th>
                  {cells.map((state, index) => (
                    <td
                      key={hours[index]}
                      className="p-0.5 border-b border-slate-800/40"
                    >
                      <div
                        title={`${room.room} at ${shortHour(hours[index])}: ${
                          state === "free" ? "free" : state === "busy" ? "booked" : "not published"
                        }`}
                        className={`h-5 rounded-sm border ${CELL_STYLES[state]}`}
                      />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-slate-400">
        Green = no booking published for the hour · red = booked · grey = the
        source publishes nothing for that hour.
        {weekStart ? " The snapshot covers the week of " : null}
        {weekStart ? weekStart : null}
        {data.availability ? ` from ${data.availability.source}` : ""}.
      </p>
    </div>
  );
}
