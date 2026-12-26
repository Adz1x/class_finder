<div align="center">

# UofT Class & Room Finder

**Find University of Toronto classes and empty classrooms — and never be told a
room number that the University has not published.**

[![Next.js](https://img.shields.io/badge/Next.js-16.4-000?logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-087ea4?logo=react&logoColor=087ea4)](https://react.dev)
[![Tailwind](https://img.shields.io/badge/Tailwind-4-38bdf8?logo=tailwindcss)](https://tailwindcss.com)
[![Python](https://img.shields.io/badge/Python-3.10--3.13-3776ab?logo=python)](https://python.org)
[![Tests](https://img.shields.io/badge/tests-185%20passing-brightgreen)](#testing)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Live](https://img.shields.io/badge/live-uoftclassfinder.tech-blue?style=for-the-badge)](https://uoftclassfinder.tech)

![Class Finder demo: live room availability at UTM](docs/images/demo.gif)

</div>

---

## Screenshots

**Classroom list** — every UTM classroom with its real availability from the
UofT Classroom Space Database, plus the classes running in each building.

![Classroom list](docs/images/classroom-list.png)

**Course timetable** — every section of a course across the week.

![Course timetable](docs/images/course-timetable.png)

**Classroom timetable** — a single room's occupancy for the snapshot week.

![Classroom timetable](docs/images/classroom-timetable.png)

**Scarborough** — the Registrar's own classroom schedule service: 96 rooms,
booked and free to the half hour.

![Scarborough](docs/images/scarborough.png)

**St. George** — the real classrooms of every building, their capacities, and
how many classes are running in each building right now.

![St. George](docs/images/st-george.png)

**Find another section** — every way of taking a course, with the ones that
fit the times you named first.

![Find another section](docs/images/section-finder.png)

---

## Reading further

- **[docs/REPORT.md](docs/REPORT.md)** — the project report: the problem, the
  room-number finding, the method, the filter funnel, the evaluation, and
  the limitations.
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — how it is put together
  and why.

---

## What it does

- **Complete course schedules** for Fall 2026 and Winter 2027 — 7,383 course
  records, 21,408 class meetings, all 8 faculties, 3 campuses.
- **Real classroom availability** for UTM, from the official UofT Classroom
  Space Database: 65 actual rooms, per-hour occupancy, real capacity.
- **Real classroom availability for St. George**, from the Space Management
  booking portal: 50 rooms with their free and busy hours.
- **Real classroom availability for Scarborough**, from the Registrar's own
  classroom schedule service: 96 rooms, booked and free to the half hour.
- **The real St. George and Scarborough classrooms** - 334 and 71 of them,
  from two University services, each with the number of students it seats.
- **How busy every building is right now**, on every campus, with the
  busiest buildings first: the closest published thing to "is there space
  here" where the University publishes no room occupancy.
- **Find another section** of a course. The University publishes every
  section of every course: MAT223H1 has seventy-six of them. Name the days
  and hours you can attend and the ones that fit come first, and a section
  that only partly fits says which of its meetings clashes.
- **A room for the times you need.** Name the days and the hours and the
  buildings answer for that window instead of for right now.
- **Search** by course code, building or classroom.
- **Weekly timetables** for a course, a building or a single classroom.
- A **Fall / Winter** switch, so you can see one term at a time.
- A payload of **83 KB** for the first screen - the dataset is split per
  campus and served compressed, so the browser only downloads the campus it
  is about to show.

| | |
|---|---|
| Class meetings | 21,408 across 7,383 course rows, 8 faculties, 3 campuses |
| Classrooms | 211 rooms with published per-hour occupancy across three campuses (65 UTM, 50 St. George, 96 Scarborough), plus 334 St. George and 71 Scarborough classrooms with their capacities |
| Invented room numbers | **0** |
| First load | **83 KB** (was 8.3 MB) |
| Tests | 185 across three layers, plus 4 automated accessibility checks |

## The part that matters: it does not make things up

The UofT timetable API publishes **no room numbers**. Not "a few missing" —
none. Across all 22,659 meeting times in the 2026-27 sessions, the
`buildingRoomNumber` field is an empty string.

An earlier version of this project guessed them anyway, from a hard-coded
table of plausible room numbers, and shipped rooms that no class was ever
scheduled in. This version deletes that code. Where the source publishes
nothing, the interface says so — once, and then gets on with it:

> **No room number is listed for these sections**

The same rule applies everywhere:

| Thing | What the app does |
|---|---|
| A class with no published room | Shows the building, and says so once in the course view |
| An hour the snapshot does not carry | Shows **unknown**, never "free" |
| A building with no published name | Shows "Name not listed" |
| A campus with no published room occupancy | Lists the classrooms that are published, and how busy each building is |

Six building codes (`AM`, `RO`, `ZO`, `BY`, `UY`, `TL`) have no published
name; those 170 meetings — 0.8% — show "Name not listed" rather than a
generated label.

Classroom availability is a **dated snapshot**, not a live feed, and the
interface says that too — in the footer, once, rather than repeating it on
every card.

### What the University publishes, campus by campus

| Campus | Classrooms | Occupancy | Source |
|---|---|---|---|
| **Mississauga** | 65 rooms, with capacity | **Per hour**, for the snapshot week | UofT Classroom Space Database |
| **St. George** | 50 rooms with occupancy, 334 classrooms with capacity | **Per hour**, for the snapshot week | UofT Space Management campus booking portal |
| **Scarborough** | 96 rooms with occupancy, 71 classrooms with capacity, type and accessibility | **Per hour**, for the snapshot week | UofT Scarborough Registrar classroom schedule service |

Every open source was checked; [§2.4 of the report](docs/REPORT.md) records
the search, including the St. George availability calendar that was
withdrawn and the Scarborough calendar that turned out to be public
after all.

**St. George's occupancy came from the least obvious place.** The
withdrawn "Calendar of Availability" application was replaced, in effect,
by the booking portal Space Management runs for recognised student groups:
its "Preferred Room" list is repopulated from a date, a start and end time
and an expected attendance, and it answers with the rooms that are free in
that slot. Fifty St. George rooms across eleven buildings, per hour, for the
week.

**Scarborough's occupancy was public all along.** Its calendar needs a
UTORid, but the Registrar's classroom schedule service behind it does not:
it answers with a JSONP request and a table of every room's week, booked
to the half hour, with the course code and instructor in each booked cell.
Ninety-six rooms across eleven buildings, and it can be refreshed with a
single command.

The service publishes half hours and the application shows hours, so a
booked half hour makes its hour booked. The application never claims a
room is free for an hour it is not.

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
```

The dataset is committed, so the app runs immediately — no scraping needed.

The Python side (scraper):

```bash
cd scraper
uv sync
uv run pytest
```

> **On Windows:** `node_modules` is a Windows install, so run npm, Next and
> uv through `cmd.exe`. Running them from WSL fails on a missing native
> binary.

## The data pipeline

The interesting bug in this project was a silent one.

`getPageableCourses` **ignores the `pageSize` you send** and always returns
20 rows per page. The previous scraper computed the page count from the page
size it had *requested*:

```
ceil(7383 / 50) = 148 pages fetched     ← but 370 pages exist
```

It wrote 2,960 of 7,383 course rows — 40% of the catalogue — and reported
success. Your own class was in the missing 60%.

The rewrite derives the page count from the rows it actually receives,
asserts `fetched == total`, detects duplicate rows, and **fails loudly**
rather than writing a partial dataset. There is a regression test for
exactly this.

```
course rows fetched : 7383 (expected 7383)
class meetings      : 21408
rooms in inventory  : 65
published rooms     : 0 (the UofT API publishes none for these sessions)
divisions covered   : APSC, ARCLA, ARTSC, ERIN, FIS, FPEH, MUSIC, SCAR
```

The dataset is written one file per campus key, and `data:verify` checks
that those files add up to the totals in `meta.json` exactly:

| Campus key | Meetings | On disk | Over the wire (gzipped) | In the UI |
|---|---:|---:|---:|---|
| `UTM` | 5,178 | 2.1 MB | **83 KB** | yes (the default) |
| `UTSG` | 12,175 | 4.8 MB | 229 KB | yes |
| `UTSC` | 3,961 | 1.5 MB | 72 KB | yes |
| `SHERIDAN` | 94 | 36 KB | 2 KB | no tab - as before |
| **Total** | **21,408** | **8.4 MB** | **387 KB** | |

### Where the numbers come from

| Source | Endpoint |
|---|---|
| Course catalogue | `POST https://api.easi.utoronto.ca/ttb/getPageableCourses` |
| Faculties | `GET https://api.easi.utoronto.ca/ttb/getMatchingDivisions` |
| UTM classroom space | `https://metis.utm.utoronto.ca/space/` (snapshot committed in `data/`) |
| St. George room availability | `https://lsm.utoronto.ca/ords/f?p=171:2` (snapshot committed in `data/rooms/`) |
| St. George classrooms | `https://lsm.utoronto.ca/webapp/f?p=210` (snapshot in `data/classrooms/`) |
| Scarborough classrooms | `https://www.utsc.utoronto.ca/iits/classroom-support` (snapshot in `data/classrooms/`) |
| Scarborough room availability | `https://intranet.utsc.utoronto.ca/intranet2/RegistrarService` (snapshot in `data/rooms/`) |
| Building names | [`cobalt-uoft/datasets`](https://github.com/cobalt-uoft/datasets) — U of T's own open-data project |

Building names from Cobalt were only accepted when the campus Cobalt records
for a building **matches the campus of the timetable classes that meet
there** — Cobalt's code space collides with the timetable's, and a blind
import would have labelled `MN` as a St. George building. Every name in
`data/building_names.json` carries its source.

## Architecture

```
src/
  app/
    layout.tsx              # shell, metadata, Font Awesome
    page.tsx                # server component -> <ClassFinder />
    globals.css             # Tailwind v4 + the dark theme
    api/schedule/[campus]/  # one gzipped payload per campus
  components/
    ClassFinder.tsx         # client component: state, routing, list view
    SectionFinder.tsx       # the sections of one course, marked against your window
    WindowControl.tsx       # the day/hour window picker
    WeeklySchedule.tsx      # the weekly grid
    lib/
      schedule.ts           # pure logic - no browser APIs, fully unit-tested
      sections.ts           # section matching and clash explanations
      window.ts             # day/hour window parsing and formatting
      types.ts              # shared types
scraper/
  src/uoft_scraper/
    api.py                  # TTB client: pagination, retries, completeness checks
    parse.py                # raw rows -> class meetings
    metis.py                # space database -> rooms + occupancy
    build.py                # assembly + provenance, split per campus
    cli.py                  # `build` and `verify`
  tests/                    # 47 pytest tests + committed API fixtures
tests/
  unit/                     # 109 Vitest tests
  e2e/                      # 29 Playwright tests
data/
  campus/<KEY>.json         # the dataset, one file per campus key
  rooms/<KEY>.json          # the classrooms with their occupancy, and where
                            #   that came from
  classrooms/<KEY>.json     # the classrooms the University lists per campus
  meta.json                 # provenance and the invariants the split must match
scripts/
  fetch-utsg-classrooms.mjs # refreshes the St. George classroom inventory
  fetch-utsc-classrooms.mjs # refreshes the Scarborough classroom inventory
  fetch-utsg-availability.mjs # refreshes the St. George room availability
  fetch-utsc-availability.mjs # refreshes the Scarborough room availability
  auth-lsm-cookies.mjs    # signs in to Space Management, saves the session
```

Three decisions worth calling out:

**The dataset is stored one file per campus.** The catalogue is 8.3 MB of
JSON, and the app only ever shows one campus at a time. Serving the whole
thing cost 8.3 MB before the first pixel; the default campus now costs
**83 KB over the wire** - a hundredfold difference - and St. George, which
is the biggest of the four, costs 229 KB. `npm run data:size` measures the
gzipped size of each payload and fails the build if the default campus
crosses 150 KB, so the win cannot quietly be given back.

**Everything that can be a pure function is one.** Time handling, term
filtering, search, room-availability states and the timetable layout all live
in `src/components/lib/schedule.ts`, which touches no browser API. That is
why 109 of the 185 tests are fast and deterministic.

**The data is verified, not trusted.** `npm run data:verify` re-checks the
committed dataset's invariants - that the per-campus files add up to the
totals in `meta.json`, that no meeting carries a room the source did not
publish, that there are no duplicates. It runs in CI.

## Testing

```bash
npm run scraper:test   # 47 pytest  - saved API fixtures, no network
npm test               # 109 Vitest - pure logic + React components
npm run test:e2e       # 29 Playwright - against the production build
npm run data:verify    # the committed dataset's invariants
npm run data:size      # the gzipped payload budget
```

| Layer | What it protects |
|---|---|
| **pytest** | The data contract: pagination completeness, the course-code and session rules, cancelled sections, the Metis weekday derivation, the hours a capture left out, the rooms-only rebuild, the per-campus split |
| **Vitest** | The app: time handling, term filtering, search, room availability states, the timetable layout, and the components — including "no invented room numbers" |
| **Playwright** | The shipped product: campus tabs, course search, the weekly timetable, the classroom view, the St. George classroom inventory, the API payload, keyboard operation |

**No test touches the network.** Every fixture is committed.

Playwright runs against a frozen copy of the dataset in `tests/fixtures/data/`,
which the app reads when `CLASS_FINDER_DATA_DIR` names it, so a data refresh
cannot break a test. The committed `data/` is covered by `data:verify`,
`data:size` and the production build.

### Accessibility

The target is **WCAG 2.1 AA**, and it is checked rather than claimed:
`@axe-core/playwright` runs against the classroom list, a course timetable, a
classroom timetable and St. George, and the build fails on any violation.

That took real fixes. The room cards, the timetable blocks and the logo were
`<div onClick>` — clickable, but invisible to the keyboard and to a screen
reader. They are buttons now, with an accessible name and a visible focus
ring. The muted grey used for secondary text was 3.8:1 against the panel
background, under the 4.5:1 that AA requires; it is 7.1:1 now. The weekly
grid scrolls sideways on a narrow screen, so it is focusable and labelled
rather than a trap for keyboard users.

This is automated coverage, not an external audit: a machine cannot judge
whether the wording makes sense.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm test` | Vitest |
| `npm run test:e2e` | Playwright |
| `npm run scraper:test` | pytest |
| `npm run data:build` | Re-fetch the timetable and rewrite `data/` |
| `npm run data:rooms` | Replace the rooms with a new space database snapshot, keeping the catalogue |
| `npm run data:verify` | Check the committed dataset's invariants |
| `npm run data:size` | Check the gzipped payload against the budget |
| `npm run screenshots` | Re-capture the images in `docs/images/` |
| `npm run data:weekly` | **Weekly**: one UofT sign-in, then the coming school week's rooms for all three campuses, checked and committed (`-- --push` to push) |
| `npm run data:refresh` | Refresh every campus that can run now (`-- --next-week` for next week); a campus without a fresh session is skipped, and the command then exits 3 |
| `node scripts/auth-session.mjs` | Sign in once (UTORid + Duo) and save the St. George and Metis sessions for the captures |
| `node scripts/fetch-utsg-classrooms.mjs` | Refresh the St. George classroom inventory |
| `node scripts/fetch-utsc-classrooms.mjs` | Refresh the Scarborough classroom inventory |
| `node scripts/fetch-utsg-availability.mjs` | Refresh St. George room availability (needs the saved session; `--next-week` or a date) |
| `node scripts/fetch-utm-availability.mjs` | Refresh Mississauga room availability from Metis (needs the saved session; `--next-week` or a date) |
| `npm run data:rooms:utsc` | Refresh the Scarborough room availability (no login needed) |

### Daily and weekly refresh

**Daily, in GitHub Actions, no sign-in** (`.github/workflows/refresh-data.yml`): the course
catalogue and Scarborough room availability come from public sources, so the
job refreshes them every morning and commits only real changes.

**Weekly, on your computer, one sign-in** (`npm run data:weekly`): St. George and
Mississauga sit behind UofT sign-on, so no credentials are stored in CI. The
command pulls the latest commits (if `main` was force-pushed, it resets to
`origin/main`, but only from a clean checkout of `main` whose commits are all
already there), opens one browser window with both systems
(sign in and approve the Duo push; the second tab usually signs itself in),
captures the coming school week for all three campuses (next week on a
weekend, the current week on a weekday), runs the dataset checks, and
commits `data: weekly refresh for week of <Monday>` when room data changed.
If one campus had to be skipped, the others are still committed and the run ends
`INCOMPLETE` with exit code 3.
It pushes only with `npm run data:weekly -- --push`, and pushing `main` deploys
the site. Each run is logged to `~/uoft-classfinder-weekly.log`.

**Daily staleness check** (`.github/workflows/snapshot-age.yml`): when the
St. George or Mississauga snapshot ended more than 8 days ago, the job opens an
issue titled "Room snapshot is stale" and closes it once both are current again.
While it is open, each run rewrites its description with the current ages, and
comments only when the set of stale campuses changes. The app itself marks any
snapshot that ended before the current week as an older week.

Mississauga is captured by asking Metis for every weekday and hour from 07:00
to 20:00 directly (`POST /space/index.php`), never from the page's own hour
menu, which leaves out 13:00 (see docs/REPORT.md). A capture that gets any page
other than a results table or a "No rooms available" row writes nothing and
saves that page to a temp file.

## Data and attribution

Class schedules come from the University of Toronto's public Timetable Builder
API. Classroom availability comes from U of T's Classroom Space Database at
Mississauga, the Space Management booking portal at St. George, and
Scarborough's Registrar classroom schedule service. The St. George classroom
inventory comes from U of T Space Management and the Scarborough inventory
from U of T Scarborough IITS. Building names come from Cobalt, U of T's
open-data project.

The University of Toronto publishes **no terms of use, rate-limit statement
or versioning policy** for the timetable API. The API is read at a polite
pace, by hand, and the result is committed as a dated snapshot so the app
does not hit U of T's servers on every visit.

This project is **not affiliated with or endorsed by the University of
Toronto**.

## License

MIT — see [LICENSE](LICENSE). The data in `data/` is a redistributed
snapshot of public University information and is not covered by that licence.
