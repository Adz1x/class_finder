"use client";

import { useLayoutEffect, useState } from "react";
import StaleSnapshotNotice from "./StaleSnapshotNotice";
import { torontoNow } from "@/components/lib/schedule";
import { snapshotWeek } from "@/components/lib/snapshot";

/** The week notice for a prerendered page, which cannot know today's date. */
export default function CampusWeekNotice({
  weekStart,
  weekEnd,
}: {
  weekStart: string;
  weekEnd: string;
}) {
  const [now, setNow] = useState<Date | null>(null);
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the clock is only safe to read after mount
    setNow(torontoNow());
  }, []);

  const week = now ? snapshotWeek(weekStart, weekEnd, now) : "current";
  if (week === "current") return null;
  return (
    <StaleSnapshotNotice
      weekStart={weekStart}
      weekEnd={weekEnd}
      upcoming={week === "upcoming"}
    />
  );
}
