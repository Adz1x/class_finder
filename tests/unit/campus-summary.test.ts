import { describe, expect, it } from "vitest";
import { longHour, missingDays, summarizeDays, weekLabel } from "@/components/lib/campus-summary";
import type { Room } from "@/components/lib/types";

function room(name: string, capacity: string, hours: Record<string, boolean>): Room {
  return {
    room: name,
    building: name.split(" ")[0],
    buildingName: null,
    capacity,
    campusKey: "UTM",
    occupancy: { "2": hours },
    hoursMissing: [],
  };
}

/** Every hour from 7 AM to 8 PM, booked only in the hours listed. */
function day(...booked: number[]): Record<string, boolean> {
  return Object.fromEntries(
    Array.from({ length: 14 }, (_, i) => [String(i + 7), booked.includes(i + 7)])
  );
}

describe("summarizeDays", () => {
  const open = room("AA 1", "20", day());
  const morning = room("BB 2", "200", day(12, 13, 14, 15, 16, 18));
  const gap = room("CC 3", "50", { "10": false, "12": false, "18": false });
  const [tuesday] = summarizeDays([open, morning, gap]);

  it("counts only published free hours", () => {
    expect(tuesday.day).toBe(2);
    expect(tuesday.counts.find((c) => c.hour === 12)).toEqual({ hour: 12, free: 2, published: 3 });
    expect(tuesday.counts.find((c) => c.hour === 14)).toEqual({ hour: 14, free: 1, published: 2 });
  });

  it("ranks daytime stretches and never bridges an unpublished hour", () => {
    expect(tuesday.stretches.map((s) => [s.room.room, s.from, s.to])).toEqual([
      ["AA 1", 9, 17],
      ["BB 2", 9, 12],
    ]);
  });

  it("lists a room for the evening only when every evening hour is published free", () => {
    expect(tuesday.evening.map((r) => r.room)).toEqual(["AA 1"]);
  });

  it("says when a day has no daytime hours at all", () => {
    expect(tuesday.daytimePublished).toBe(true);
    const [evenings] = summarizeDays([room("DD 4", "10", { "18": false, "19": false })]);
    expect(evenings.daytimePublished).toBe(false);
  });
});

describe("missingDays", () => {
  it("names only the unpublished days inside the week", () => {
    expect(missingDays("2026-11-30", "2026-12-04", [2, 3, 4, 5])).toEqual([1]);
    expect(missingDays("2026-11-30", "2026-12-06", [1, 2, 3, 4, 5, 6, 7])).toEqual([]);
  });
});

describe("labels", () => {
  it("formats hours and the week", () => {
    expect([longHour(9), longHour(12), longHour(21)]).toEqual(["9 AM", "12 PM", "9 PM"]);
    expect(weekLabel("2026-11-30", "2026-12-04")).toBe("November 30 to December 4, 2026");
  });
});
