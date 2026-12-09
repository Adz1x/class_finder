import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import DayCalendar from "@/components/DayCalendar";
import type { Dataset, Room } from "@/components/lib/types";
import { sampleDatasets } from "../fixtures/sample-dataset";

/** `count` rooms, each free at 9:00 on the Monday. */
function datasetWith(count: number): Dataset {
  const rooms: Room[] = Array.from({ length: count }, (_, index) => ({
    ...sampleDatasets.UTM.rooms[0],
    room: `MN ${1000 + index}`,
    occupancy: { 1: { 9: false } },
  }));
  return { ...sampleDatasets.UTM, rooms };
}

function renderCalendar(count: number, now: Date) {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(now);
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(
    <DayCalendar data={datasetWith(count)} campusName="Mississauga" onOpenRoom={() => {}} />,
  );
  return user;
}

/** The chips are the buttons named by a room number alone. */
const chips = () => screen.queryAllByRole("button", { name: /^MN \d+$/ });

afterEach(() => {
  vi.useRealTimers();
});

const SNAPSHOT_MONDAY = new Date(2026, 9, 19, 9, 0, 0);

describe("DayCalendar", () => {
  it("dates the day while the snapshot is current", () => {
    renderCalendar(1, SNAPSHOT_MONDAY);

    expect(screen.getByRole("heading")).toHaveTextContent("Day calendar · Monday2026-10-19");
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  it("names an older snapshot rather than dating the day", () => {
    renderCalendar(1, new Date(2026, 10, 30, 9, 0, 0));

    expect(screen.getByRole("heading")).toHaveTextContent(
      "Day calendar · MondayLast published week of 2026-10-19",
    );
    expect(screen.getByRole("note")).toHaveTextContent(
      "Historical snapshot — week of 2026-10-19 to 2026-10-23.",
    );
    expect(screen.getByRole("note")).toHaveTextContent(
      "The published week has ended",
    );
  });

  it("shows 12 free rooms, then all of them on request", async () => {
    const user = renderCalendar(15, SNAPSHOT_MONDAY);

    expect(chips()).toHaveLength(12);
    const toggle = screen.getByRole("button", { name: "Show all 15" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await user.click(toggle);
    expect(chips()).toHaveLength(15);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveAccessibleName("Show fewer");

    await user.click(toggle);
    expect(chips()).toHaveLength(12);
  });

  it("offers no toggle when every free room already shows", () => {
    renderCalendar(12, SNAPSHOT_MONDAY);

    expect(chips()).toHaveLength(12);
    expect(screen.queryByRole("button", { name: /Show all/ })).not.toBeInTheDocument();
  });
});
