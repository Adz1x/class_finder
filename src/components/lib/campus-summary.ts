/**
 * Pure helpers for the plain-text answers on the campus pages: how many rooms
 * have no booking at a few hours, which stay unbooked longest, and which are
 * unbooked all evening.
 *
 * Only an hour the source publishes as free counts. An unpublished hour never
 * does, the same rule as the day calendar.
 */

import { cellState, coveredDays, isoDateOf } from "./day-calendar";
import type { Room } from "./types";

export const SAMPLE_HOURS = [10, 12, 14, 16, 18];
const DAYTIME = { from: 9, to: 17 };
export const EVENING = { from: 17, to: 21 };
const SHORTEST_STRETCH = 2;
const STRETCHES_PER_DAY = 5;

export interface HourCount {
  hour: number;
  /** Rooms with no booking in the hour. */
  free: number;
  /** Rooms whose source publishes the hour at all. */
  published: number;
}

export interface Stretch {
  room: Room;
  from: number;
  /** The hour the stretch ends: 17 means "until 5 PM". */
  to: number;
}

export interface DaySummary {
  day: number;
  counts: HourCount[];
  /** False when no room publishes any daytime hour, so stretches say nothing. */
  daytimePublished: boolean;
  /** The longest unbooked daytime stretches, longest first. */
  stretches: Stretch[];
  /** Rooms with no booking in any evening hour, biggest first. */
  evening: Room[];
}

const seats = (room: Room) => Number(room.capacity) || 0;

const biggestFirst = (a: Room, b: Room) =>
  seats(b) - seats(a) || a.room.localeCompare(b.room);

function longestStretch(room: Room, day: number): Stretch | null {
  let best: Stretch | null = null;
  let start: number | null = null;
  for (let hour = DAYTIME.from; hour < DAYTIME.to; hour++) {
    if (cellState(room, day, hour) !== "free") {
      start = null;
      continue;
    }
    start ??= hour;
    if (!best || hour + 1 - start > best.to - best.from) {
      best = { room, from: start, to: hour + 1 };
    }
  }
  return best && best.to - best.from >= SHORTEST_STRETCH ? best : null;
}

function freeAllEvening(room: Room, day: number): boolean {
  for (let hour = EVENING.from; hour < EVENING.to; hour++) {
    if (cellState(room, day, hour) !== "free") return false;
  }
  return true;
}

function publishesDaytime(room: Room, day: number): boolean {
  for (let hour = DAYTIME.from; hour < DAYTIME.to; hour++) {
    if (cellState(room, day, hour) !== "unpublished") return true;
  }
  return false;
}

/** Days inside the snapshot's week that no room publishes. */
export function missingDays(weekStart: string, weekEnd: string, covered: number[]): number[] {
  return [1, 2, 3, 4, 5, 6, 7].filter(
    (day) => !covered.includes(day) && isoDateOf(weekStart, day) <= weekEnd
  );
}

export function summarizeDays(rooms: Room[]): DaySummary[] {
  return coveredDays(rooms).map((day) => ({
    day,
    counts: SAMPLE_HOURS.map((hour) => {
      const states = rooms.map((room) => cellState(room, day, hour));
      return {
        hour,
        free: states.filter((state) => state === "free").length,
        published: states.filter((state) => state !== "unpublished").length,
      };
    }),
    daytimePublished: rooms.some((room) => publishesDaytime(room, day)),
    stretches: rooms
      .map((room) => longestStretch(room, day))
      .filter((stretch): stretch is Stretch => stretch !== null)
      .sort((a, b) => b.to - b.from - (a.to - a.from) || biggestFirst(a.room, b.room))
      .slice(0, STRETCHES_PER_DAY),
    evening: rooms.filter((room) => freeAllEvening(room, day)).sort(biggestFirst),
  }));
}

/** "9 AM" / "12 PM" / "9 PM". */
export function longHour(hour: number): string {
  return `${hour % 12 || 12} ${hour % 24 >= 12 ? "PM" : "AM"}`;
}

/** "November 30" from "2026-11-30", whatever the server's time zone. */
export function monthDay(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** "November 30 to December 4, 2026". */
export function weekLabel(weekStart: string, weekEnd: string): string {
  return `${monthDay(weekStart)} to ${monthDay(weekEnd)}, ${weekEnd.slice(0, 4)}`;
}
