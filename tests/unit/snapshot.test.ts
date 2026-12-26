import { describe, expect, it } from "vitest";
import { isStaleSnapshot, snapshotWeek } from "@/components/lib/snapshot";

const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min);

describe("isStaleSnapshot", () => {
  it("is stale once a new week starts after the snapshot's last day", () => {
    // Friday 2026-10-23 was the last day; Monday 26 starts the next week.
    expect(isStaleSnapshot("2026-10-23", at(2026, 10, 26, 0, 0))).toBe(true);
    expect(isStaleSnapshot("2026-10-23", at(2026, 11, 30))).toBe(true);
  });

  it("is current through the Sunday of its own week", () => {
    expect(isStaleSnapshot("2026-10-23", at(2026, 10, 19))).toBe(false);
    expect(isStaleSnapshot("2026-10-23", at(2026, 10, 25, 23, 59))).toBe(false);
  });

  it("counts a snapshot ending on Sunday the same way", () => {
    expect(isStaleSnapshot("2026-10-25", at(2026, 10, 25, 23, 59))).toBe(false);
    expect(isStaleSnapshot("2026-10-25", at(2026, 10, 26, 0, 0))).toBe(true);
  });

  it("treats next week's snapshot as current", () => {
    // The weekly refresh runs on Sunday for the coming week.
    expect(isStaleSnapshot("2026-12-04", at(2026, 11, 29))).toBe(false);
  });

  it("compares across a year boundary", () => {
    expect(isStaleSnapshot("2026-12-25", at(2027, 1, 4))).toBe(true);
    expect(isStaleSnapshot("2027-01-01", at(2026, 12, 31))).toBe(false);
  });

  it.each([undefined, null, "", "soon", "2026-1-5"])(
    "makes no claim about an unreadable date (%s)",
    (weekEnd) => {
      expect(isStaleSnapshot(weekEnd, at(2026, 11, 30))).toBe(false);
    },
  );
});

describe("snapshotWeek", () => {
  const at = (now: Date) => snapshotWeek("2026-10-19", "2026-10-23", now);
  it("is upcoming until the Monday, current through the Sunday, then ended", () => {
    expect(at(new Date(2026, 9, 18, 23, 59))).toBe("upcoming");
    expect(at(new Date(2026, 9, 19, 0, 0))).toBe("current");
    expect(at(new Date(2026, 9, 25, 23, 59))).toBe("current");
    expect(at(new Date(2026, 9, 26, 0, 0))).toBe("ended");
  });
  it("makes no claim without dates", () => {
    expect(snapshotWeek(undefined, undefined, new Date(2026, 9, 19))).toBe("current");
  });
});
