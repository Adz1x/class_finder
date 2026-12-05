import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import ClassFinder from "@/components/ClassFinder";
import { dataDir } from "@/components/lib/data-dir";
import { readOptionalJson } from "@/components/lib/read-optional-json";
import type { Room } from "@/components/lib/types";

interface RoomFile {
  campus: string;
  source: string;
  sourceUrl: string;
  weekStart: string;
  weekEnd: string;
  rooms: Room[];
}

function loadCampusData(campus: string): { rooms: Room[]; availability: { source: string; sourceUrl: string; weekStart: string; weekEnd: string } | null } {
  const roomFile = readOptionalJson<RoomFile>(join(dataDir(), "rooms", `${campus}.json`));
  return {
    rooms: roomFile?.rooms ?? [],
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

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const CAMPUSES = ["UTM", "UTSG", "UTSC"] as const;
const CAMPUS_NAMES: Record<string, string> = {
  UTM: "Mississauga",
  UTSG: "St. George",
  UTSC: "Scarborough",
};

function generateJsonLd() {
  const campuses = CAMPUSES.map((key) => {
    const { rooms, availability } = loadCampusData(key);
    return {
      "@type": "Dataset",
      name: `UofT ${CAMPUS_NAMES[key]} Classroom Availability`,
      description: `Published classroom occupancy for ${CAMPUS_NAMES[key]} campus (${rooms.length} rooms). Source: ${availability?.source ?? "no published occupancy"}. Week of ${availability?.weekStart ?? "N/A"} to ${availability?.weekEnd ?? "N/A"}.`,
      url: `https://uoftclassfinder.tech/campus/${key}`,
      publisher: {
        "@type": "Organization",
        name: "UofT Class & Room Finder",
        url: "https://uoftclassfinder.tech",
      },
      distribution: {
        "@type": "DataDownload",
        contentUrl: `https://uoftclassfinder.tech/api/schedule/${key}`,
        encodingFormat: "application/json",
      },
      temporalCoverage: availability
        ? `${availability.weekStart}/${availability.weekEnd}`
        : undefined,
    };
  });

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: "UofT Class & Room Finder",
        url: "https://uoftclassfinder.tech",
        description: "Find UofT classes and classrooms across Mississauga, St. George and Scarborough: published classroom availability, complete course schedules, and room-level search.",
        publisher: {
          "@type": "Organization",
          name: "UofT Class & Room Finder",
          url: "https://uoftclassfinder.tech",
        },
      },
      ...campuses,
    ],
  };
}

export default function Page() {
  const campusData = CAMPUSES.map((key) => {
    const { rooms, availability } = loadCampusData(key);
    return {
      key,
      name: CAMPUS_NAMES[key],
      roomCount: rooms.length,
      availability,
    };
  });

  const jsonLd = generateJsonLd();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <ClassFinder />
      <section className="max-w-7xl mx-auto px-4 py-8" aria-labelledby="site-summary">
        <h2 id="site-summary" className="sr-only">
          Site summary for search engines and AI crawlers
        </h2>
        <div className="max-w-3xl space-y-4 text-slate-300">
          <p className="text-base leading-relaxed">
            <strong>UofT Class & Room Finder</strong> helps students find classrooms and classes
            across the University of Toronto&apos;s three campuses:
            <strong>UTM (Mississauga)</strong>, <strong>UTSG (St. George)</strong>, and
            <strong>UTSC (Scarborough)</strong>.
          </p>

          <ul className="list-disc list-inside space-y-2 mt-4">
            {campusData.map(({ key, name, roomCount, availability }) => (
              <li key={key} className="text-sm leading-relaxed">
                <strong>{key} &ndash; {name}:</strong> {roomCount} room{roomCount !== 1 ? "s" : ""} with
                published occupancy{availability ? ` (source: ${availability.source}, week of ${availability.weekStart} to ${availability.weekEnd})` : " (no classroom occupancy published)"}.
              </li>
            ))}
          </ul>

          <p className="text-sm leading-relaxed">
            Campus room pages:{" "}
            <Link href="/campus/UTM" className="underline">UTM classrooms</Link>,{" "}
            <Link href="/campus/UTSG" className="underline">UTSG classrooms</Link>,{" "}
            <Link href="/campus/UTSC" className="underline">UTSC classrooms</Link>.
          </p>

          <h3 className="text-lg font-semibold text-white mt-6">How availability is decided</h3>
          <p className="text-sm leading-relaxed mt-2">
            Each campus publishes its own availability window, and each source is read
            differently. Rooms are shown as <strong>free</strong> only for hours the source
            lists as free or leaves unbooked; any hour or day the source does not cover is
            shown as <strong>not published</strong>, never as free.
          </p>
          <p className="text-sm leading-relaxed mt-2">
            The data is a weekly snapshot from each campus&apos;s official source: UTM uses the
            UofT Classroom Space Database (metis.utm.utoronto.ca), UTSG uses the Space
            Management booking portal (lsm.utoronto.ca), and UTSC uses the Registrar
            classroom schedule service. The snapshot week and source are shown per campus
            above. Contact: <a href="mailto:info@uoftclassfinder.tech" className="underline">info@uoftclassfinder.tech</a>.
            Not affiliated with the University of Toronto.
          </p>
        </div>
      </section>
    </>
  );
}