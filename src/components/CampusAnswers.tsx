import Link from "next/link";
import {
  EVENING,
  SAMPLE_HOURS,
  longHour,
  missingDays,
  monthDay,
  summarizeDays,
  weekLabel,
} from "@/components/lib/campus-summary";
import { dayName, isoDateOf } from "@/components/lib/day-calendar";
import type { Availability, Room } from "@/components/lib/types";

const EVENING_EXAMPLES = 6;

interface Props {
  campus: string;
  /** What students call the campus: "UTM", "St. George", "UTSC". */
  shortName: string;
  rooms: Room[];
  availability: Availability;
}

function seatNote(room: Room): string {
  return Number(room.capacity) ? ` (${Number(room.capacity)} seats)` : "";
}

/**
 * The campus page's plain-text answers, rendered on the server so a search or
 * answer engine can read them without running the app.
 */
export default function CampusAnswers({ campus, shortName, rooms, availability }: Props) {
  const days = summarizeDays(rooms);
  const week = weekLabel(availability.weekStart, availability.weekEnd);
  const heading = (day: number) =>
    `${dayName(day)}, ${monthDay(isoDateOf(availability.weekStart, day))}`;
  const missing = missingDays(
    availability.weekStart,
    availability.weekEnd,
    days.map(({ day }) => day)
  );
  // The source's bracketed technical note stays in the page header, out of sentences.
  const source = availability.source.replace(/ \([^)]*\)$/, "");
  const calendar = (
    <Link href={`/#/day/${campus}`} className="underline underline-offset-2 text-blue-300">
      {shortName} day calendar
    </Link>
  );

  const questions = [
    {
      question: `Where can I study at ${shortName} when the library is full?`,
      answer: (
        <>
          One option is a classroom with no booking. The lists above name some from the
          published schedule, and the {calendar} shows every room hour by hour. An
          unbooked room may still be locked or closed to students.
        </>
      ),
    },
    {
      question: `How do I find an empty classroom at ${shortName} between classes?`,
      answer: (
        <>
          Open the {calendar}, pick the day and look across your hour. Green means the
          schedule shows no booking, red means booked, and gray means the source publishes
          nothing for that hour.
        </>
      ),
    },
    {
      question: "Is a room with no booking guaranteed to be empty?",
      answer: (
        <>
          No. This is a weekly snapshot, not live. It can miss last-minute changes and some
          exam or event bookings, and it cannot tell whether a room is unlocked or already
          has someone in it. Check the door, and leave if a class or booked group arrives.
        </>
      ),
    },
    {
      question: "Do I need an account, and is this an official University of Toronto site?",
      answer: (
        <>
          No account is needed and the site is free. It does not reserve rooms. It is an
          independent student project, not affiliated with the University of Toronto, and
          this campus&apos;s data comes from the {source}.
        </>
      ),
    },
  ];

  return (
    <div className="mb-10 space-y-8 text-sm leading-relaxed text-slate-300">
      <p>
        These figures cover {rooms.length} classrooms for the week of {week}, taken from the{" "}
        {source}. &quot;No booking&quot; means the schedule shows nothing in the room for that
        hour.
        {missing.length
          ? ` No schedule was published for ${missing.map(heading).join(", ")}.`
          : ""}{" "}
        For any other hour, open the {calendar}.
      </p>

      <section aria-labelledby="free-by-hour">
        <h2 id="free-by-hour" className="text-xl font-bold text-white mb-3">
          How many {shortName} classrooms have no booking?
        </h2>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="free-by-hour">
          <table className="w-full border-collapse text-left">
            <caption className="text-xs text-slate-400 text-left mb-2">
              Rooms with no booking, out of the rooms whose schedule covers that hour.
            </caption>
            <thead>
              <tr className="border-b border-slate-700">
                <th scope="col" className="py-2 pr-4">Day</th>
                {SAMPLE_HOURS.map((hour) => (
                  <th key={hour} scope="col" className="py-2 pr-4 whitespace-nowrap">
                    {longHour(hour)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days.map(({ day, counts }) => (
                <tr key={day} className="border-b border-slate-800">
                  <th scope="row" className="py-2 pr-4 font-medium text-white whitespace-nowrap">
                    {heading(day)}
                  </th>
                  {counts.map(({ hour, free, published }) => (
                    <td key={hour} className="py-2 pr-4 whitespace-nowrap">
                      {published ? `${free} of ${published}` : "not published"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="longest-free">
        <h2 id="longest-free" className="text-xl font-bold text-white mb-3">
          Which {shortName} rooms stay unbooked the longest?
        </h2>
        {days.map(({ day, daytimePublished, stretches, evening }) => (
          <div key={day} className="mb-4">
            <h3 className="font-semibold text-white">{heading(day)}</h3>
            <p>
              {!daytimePublished
                ? "No hours between 9 AM and 5 PM were published."
                : stretches.length
                ? `${stretches.length > 1 ? "Some of the longest stretches" : "Longest stretch"} with no booking between 9 AM and 5 PM: ${stretches
                    .map(
                      ({ room, from, to }) =>
                        `${room.room}${seatNote(room)} from ${longHour(from)} to ${longHour(to)}`
                    )
                    .join("; ")}.`
                : "No room has two unbooked hours in a row between 9 AM and 5 PM."}
            </p>
            {evening.length ? (
              <p>
                {evening.length} room{evening.length !== 1 ? "s have" : " has"} no booking from{" "}
                {longHour(EVENING.from)} to {longHour(EVENING.to)}
                {evening.length > EVENING_EXAMPLES ? ", including " : ": "}
                {evening
                  .slice(0, EVENING_EXAMPLES)
                  .map((room) => room.room)
                  .join(", ")}
                .
              </p>
            ) : null}
          </div>
        ))}
      </section>

      <section aria-labelledby="questions">
        <h2 id="questions" className="text-xl font-bold text-white mb-3">
          Questions students ask
        </h2>
        {questions.map(({ question, answer }) => (
          <div key={question} className="mb-4">
            <h3 className="font-semibold text-white">{question}</h3>
            <p>{answer}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
