import { join } from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import CampusAnswers from "@/components/CampusAnswers";
import CampusWeekNotice from "@/components/CampusWeekNotice";
import { dataDir } from "@/components/lib/data-dir";
import { readOptionalJson } from "@/components/lib/read-optional-json";
import { weekLabel } from "@/components/lib/campus-summary";
import { classroomKey } from "@/components/lib/schedule";
import type { Room, Classroom } from "@/components/lib/types";

interface RoomFile {
  campus: string;
  source: string;
  sourceUrl: string;
  weekStart: string;
  weekEnd: string;
  rooms: Room[];
}

function loadCampusData(campus: string): { rooms: Room[]; classrooms: Classroom[]; inventorySource: string | null; availability: { source: string; sourceUrl: string; weekStart: string; weekEnd: string } | null } {
  const root = dataDir();
  const roomFile = readOptionalJson<RoomFile>(join(root, "rooms", `${campus}.json`));

  // A campus without a published inventory has no classrooms file.
  const classroomFile = readOptionalJson<{
    source: string;
    classrooms: Record<string, Omit<Classroom, "building">[]>;
  }>(join(root, "classrooms", `${campus}.json`));

  const classrooms: Classroom[] = [];
  for (const [building, rooms] of Object.entries(classroomFile?.classrooms ?? {})) {
    for (const room of rooms) {
      classrooms.push({
        ...room,
        building,
        capacity: room.capacity ?? null,
      });
    }
  }

  return {
    rooms: roomFile?.rooms ?? [],
    classrooms,
    inventorySource: classroomFile?.source ?? null,
    availability: roomFile
      ? {
          source: roomFile.source,
          sourceUrl: roomFile.sourceUrl,
          weekStart: roomFile.weekStart,
          weekEnd: roomFile.weekEnd,
        }
      : null,
  };
}

const CAMPUS_NAMES: Record<string, string> = {
  UTM: "Mississauga",
  UTSG: "St. George",
  UTSC: "Scarborough",
};

/** What students call each campus. */
const SHORT_NAMES: Record<string, string> = {
  UTM: "UTM",
  UTSG: "St. George",
  UTSC: "UTSC",
};

const PAGE_HEADINGS: Record<string, string> = {
  UTM: "Empty classrooms at UTM (Mississauga)",
  UTSG: "Empty classrooms at St. George (UTSG)",
  UTSC: "Empty classrooms at UTSC (Scarborough)",
};

// All three campuses are prerendered, so there is no instant-navigation shell to validate.
export const instant = false;

export async function generateStaticParams() {
  return [{ campus: "UTM" }, { campus: "UTSG" }, { campus: "UTSC" }];
}

export async function generateMetadata({ params }: { params: Promise<{ campus: string }> }): Promise<Metadata> {
  const { campus } = await params;

  // Codes are uppercase only, so a page has exactly one address.
  if (!Object.hasOwn(CAMPUS_NAMES, campus)) {
    notFound();
  }

  const { rooms, availability } = loadCampusData(campus);
  const heading = PAGE_HEADINGS[campus];
  const description = availability
    ? `Find a study room at ${SHORT_NAMES[campus]}: which of ${rooms.length} classrooms have no booking, hour by hour, for the week of ${weekLabel(availability.weekStart, availability.weekEnd)}. Free student project.`
    : `Classrooms on the ${CAMPUS_NAMES[campus]} campus. No room occupancy is published.`;

  return {
    title: `${heading} – UofT Class & Room Finder`,
    description,
    alternates: {
      canonical: `https://uoftclassfinder.tech/campus/${campus}`,
    },
    openGraph: {
      title: heading,
      description,
      type: "website",
      images: ["/og.png"],
    },
  };
}

function groupRoomsByBuilding(rooms: Room[], classrooms: Classroom[]) {
  // The occupancy feed and the inventory write the same room in different
  // shapes (UTSC "AA-112" vs "AA112"), so they are matched the same way the
  // app does: through classroomKey.
  const inventoryByKey = new Map(
    classrooms.map((c) => [classroomKey(c.building, c.room), c])
  );

  const grouped = new Map<string, { building: string; buildingName: string | null; rooms: (Room & { classroom?: Classroom })[] }>();

  for (const room of rooms) {
    const key = room.building;
    const existing = grouped.get(key) ?? {
      building: key,
      buildingName: room.buildingName,
      rooms: [],
    };
    const classroom = inventoryByKey.get(classroomKey(room.building, room.room));
    existing.rooms.push({ ...room, classroom });
    grouped.set(key, existing);
  }

  return Array.from(grouped.values()).sort((a, b) => a.building.localeCompare(b.building));
}

/** One capacity per room: the occupancy source's, else the inventory's. */
function formatCapacity(room: Room, classroom: Classroom | undefined): string {
  const capacity = room.capacity || classroom?.capacity;
  if (!capacity) return "capacity not published";
  const num = Number(capacity);
  return isNaN(num) ? String(capacity) : `${num.toLocaleString()} seats`;
}

export default async function CampusPage({ params }: { params: Promise<{ campus: string }> }) {
  const { campus } = await params;

  if (!Object.hasOwn(CAMPUS_NAMES, campus)) {
    notFound();
  }

  const name = CAMPUS_NAMES[campus];
  const { rooms, classrooms, inventorySource, availability } = loadCampusData(campus);
  const grouped = groupRoomsByBuilding(rooms, classrooms);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 antialiased">
      <header className="uoft-header border-b border-blue-800/60 sticky top-0 z-40 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-3 cursor-pointer text-left"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/x-logo.png"
              alt=""
              width={40}
              height={40}
              className="w-10 h-10 rounded-full border border-white/20"
            />
            <div>
              <p className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                UofT Class & Room Finder
              </p>
              <p className="text-xs text-blue-200 font-medium">
                Classroom Availability & Course Schedules
              </p>
            </div>
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto w-full px-4 py-8">
        <nav className="mb-6" aria-label="Breadcrumb">
          <ol className="flex items-center gap-2 text-sm text-slate-400">
            <li>
              <Link href="/" className="hover:text-white transition">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href="/" className="hover:text-white transition">
                Campuses
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li className="text-white font-medium" aria-current="page">
              {campus} – {name}
            </li>
          </ol>
        </nav>

        <div className="mb-8">
          <h1 className="text-3xl font-extrabold text-white">
            {PAGE_HEADINGS[campus]}
          </h1>
          <p className="text-slate-300 mt-2">
            {rooms.length} room{rooms.length !== 1 ? "s" : ""} with published occupancy
            {availability
              ? ` • Occupancy source: ${availability.source} • Week of ${availability.weekStart} to ${availability.weekEnd}`
              : " • No classroom occupancy published for this campus"}
          </p>
          {inventorySource ? (
            <p className="text-xs text-slate-400 mt-2">
              Room types, accessibility details and some or all seat counts come
              from the campus classroom inventory, not the occupancy source:{" "}
              <a href={inventorySource} className="underline underline-offset-2 break-all">
                {inventorySource}
              </a>
            </p>
          ) : null}
        </div>

        {availability && rooms.length ? (
          <>
            <CampusWeekNotice
              weekStart={availability.weekStart}
              weekEnd={availability.weekEnd}
            />
            <CampusAnswers
              campus={campus}
              shortName={SHORT_NAMES[campus]}
              rooms={rooms}
              availability={availability}
            />
          </>
        ) : null}

        {grouped.length ? (
          <h2 className="text-xl font-bold text-white mb-4">All rooms by building</h2>
        ) : null}

        {grouped.length === 0 ? (
          <div className="text-center py-16 bg-slate-900/50 rounded-2xl border border-slate-800">
            <p className="text-slate-200 font-bold text-base">
              No published classroom occupancy for {name}
            </p>
            <p className="text-xs text-slate-400 mt-2">
              This campus does not publish room-by-room occupancy data.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {grouped.map(({ building, buildingName, rooms: buildingRooms }) => (
              <section key={building} className="bg-slate-900/40 border border-slate-800/90 rounded-2xl p-4 space-y-3 shadow-md">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2.5 text-left">
                    <span className="px-2.5 py-1 rounded-lg bg-blue-600/20 border border-blue-500/30 text-blue-300 font-bold text-xs">
                      {building}
                    </span>
                    <h3 className="font-bold text-white text-base">
                      {buildingName ?? building}
                    </h3>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
                    {buildingRooms.length} room{buildingRooms.length !== 1 ? "s" : ""}
                  </span>
                </div>

                <div className="space-y-2">
                  {buildingRooms
                    .sort((a, b) => a.room.localeCompare(b.room))
                    .map((room) => (
                      <div
                        key={room.room}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-900/60 border border-slate-800 rounded-xl hover:border-blue-500/50 transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-base font-bold text-white shrink-0">
                            {room.room}
                          </span>
                          <span className="text-xs text-slate-400 font-medium">
                            {formatCapacity(room, room.classroom)}
                            {room.classroom?.type ? ` • ${room.classroom.type}` : ""}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {room.classroom?.physicalAccessibility === "Yes" && (
                            <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              Physically accessible
                            </span>
                          )}
                          {room.classroom?.assistiveListening === "Yes" && (
                            <span className="text-xs px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                              Assistive listening
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </section>
            ))}
          </div>
        )}

        <footer className="mt-12 pt-6 border-t border-slate-800/80 text-center text-xs text-slate-400">
          <p>
            <Link
              href="/"
              className="underline underline-offset-2 hover:text-slate-200"
            >
              ← Back to homepage
            </Link>
          </p>
          <p className="mt-2">
            Contact{" "}
            <a
              href="mailto:info@uoftclassfinder.tech"
              className="underline underline-offset-2 hover:text-slate-200"
            >
              info@uoftclassfinder.tech
            </a>{" "}
            • Not affiliated with the University of Toronto
          </p>
        </footer>
      </main>
    </div>
  );
}