import { describe, expect, it } from "vitest";
import {
  issueAction,
  staleChangeComment,
  staleReport,
  staleSnapshots,
} from "../../scripts/lib/snapshot-age.mjs";

const week = (campus: string, weekStart: string, weekEnd: string) => ({
  campus,
  weekStart,
  weekEnd,
});

const utm = week("UTM", "2026-10-19", "2026-10-23");
const utsg = week("UTSG", "2026-10-19", "2026-10-25");

describe("staleSnapshots", () => {
  it("allows 8 days and reports the ninth", () => {
    const current = week("UTSG", "2026-10-26", "2026-11-01");
    expect(staleSnapshots([utm, current], "2026-10-31")).toEqual([]);
    expect(staleSnapshots([utm, current], "2026-11-01")).toEqual([{ ...utm, ageDays: 9 }]);
  });

  it("reports both campuses with their ages", () => {
    expect(staleSnapshots([utm, utsg], "2026-11-30").map((s) => [s.campus, s.ageDays])).toEqual([
      ["UTM", 38],
      ["UTSG", 36],
    ]);
  });

  it("does not watch Scarborough, which CI refreshes itself", () => {
    const utsc = week("UTSC", "2026-01-05", "2026-01-11");
    const fresh = [
      week("UTM", "2026-11-30", "2026-12-04"),
      week("UTSG", "2026-11-30", "2026-12-06"),
    ];
    expect(staleSnapshots([...fresh, utsc], "2026-11-30")).toEqual([]);
  });

  it("fails on a missing or unreadable watched snapshot", () => {
    expect(() => staleSnapshots([utm], "2026-11-30")).toThrow(/UTSG/);
    expect(() =>
      staleSnapshots([utm, week("UTSG", "2026-11-30", "2026-02-30")], "2026-11-30"),
    ).toThrow(/UTSG/);
  });
});

describe("staleReport", () => {
  it("names the campus, the age and the fix", () => {
    const report = staleReport(staleSnapshots([utm, utsg], "2026-11-30"), "2026-11-30");
    expect(report).toContain("**UTM**: week of 2026-10-19, ended 2026-10-23 (38 days ago)");
    expect(report).toContain("**UTSG**");
    expect(report).toContain("`npm run data:weekly -- --push`");
    expect(report).toContain("Duo");
  });
});

describe("staleChangeComment", () => {
  const both = staleSnapshots([utm, utsg], "2026-11-30");
  const body = staleReport(both, "2026-11-30");

  it("stays quiet while the same campuses are stale, however old", () => {
    const later = staleSnapshots([utm, utsg], "2026-12-15");
    expect(staleChangeComment(body, later, "2026-12-15")).toBeNull();
  });

  it("reports a campus that stops being stale", () => {
    expect(staleChangeComment(body, [both[0]], "2026-12-01")).toContain(
      "changed from UTM, UTSG to UTM.",
    );
  });

  it("reports a campus that becomes stale", () => {
    const one = staleReport([both[1]], "2026-11-30");
    expect(staleChangeComment(one, both, "2026-12-01")).toContain(
      "changed from UTSG to UTM, UTSG.",
    );
  });

  it("reads a body saved with Windows line endings", () => {
    const saved = body.replaceAll("\n", "\r\n");
    expect(staleChangeComment(saved, both, "2026-12-01")).toBeNull();
    expect(staleChangeComment(saved, [both[1]], "2026-12-01")).toContain("to UTSG.");
  });

  it("stays quiet when the body no longer records the campuses", () => {
    expect(staleChangeComment("edited by hand", both, "2026-12-01")).toBeNull();
  });
});

describe("issueAction", () => {
  it.each([
    [1, null, "create"],
    [2, 7, "update"],
    [0, 7, "close"],
    [0, null, "none"],
  ])("%i stale with open issue %s: %s", (count, open, action) => {
    expect(issueAction(count, open)).toBe(action);
  });
});
