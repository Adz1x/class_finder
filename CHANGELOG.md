# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixes
- **No class is "running now" on a break, in exams or over the holidays.** The app knows each session's teaching dates (`TEACHING_DATES` in `schedule.ts`); a unit test fails when the data carries a session without them.
- **A room week that has not started is labelled as the coming week**, and campus pages carry the same notice.
- **A weekly refresh that skipped a campus no longer reports done.** `refresh-data.mjs` and `weekly-refresh.mjs` exit 3; the campuses that ran are still committed.
- **The scraper picks the academic year by date**, refuses to write an empty catalogue, records the row count the API reported, and stops on a Metis row it cannot read instead of marking the room booked.
- **Security headers** on every page (CSP, nosniff, no framing), stricter cookie path matching and owner-only session files in the capture scripts.
- **CI runs on the daily data push**, and the browser tests no longer depend on the machine's timezone.
- **UTM showed almost every room booked all week: the capture misread Metis.** Three bugs in the first live run of the JavaScript capture (week of 2026-11-30), none of them on the University's side:
  - Metis's results page leaves out `</tr>`, and `tableRows` read each row up to the next `</tr>`, so every row but the last looked like a layout row. Each answer kept one free room, the last one: every building's highest-numbered room. A row now ends at its `</tr>` or where the next row or its table begins.
  - The hour was sent as `7`; Metis only answers `07`, and answered `7`, `8` and `9` with "No rooms available", so every morning read as fully booked. The hour is now sent as two digits (`metisHour`).
  - Metis publishes a rolling window of school days from today and answers any other date "No rooms available". A capture run on a Tuesday recorded Monday as every room booked. The capture now reads Metis's own date menu (`metisPublishedDates`) and records a date outside it as not published.
  Together with keeping rooms Metis does not list (below), those misread hours turned into "booked". The capture now also refuses to write a week in which no hour lists more than one free room, which is how a misread page looks. The week of 2026-11-30 has to be captured again.
- **A missed Sunday sign-in is retried.** `scripts/weekly-refresh.mjs` stops with nothing to do when UTM and St. George already hold the coming school week (`--force` refreshes anyway), so the scheduled task can also run on Monday and Tuesday and only asks for Duo until one run succeeds.
- **A UTM room booked all week no longer drops out of the inventory.** Metis lists only free rooms, so the weekly rebuild saw just the rooms free at least once: the end-of-term week of 2026-11-30 left `data/rooms/UTM.json` with 18 rooms where the week of 2026-10-19 had 65. `uoft-scraper rebuild-rooms` (and `build`) now keep every room already in the committed `data/rooms/UTM.json`, plus any file passed with the new `--known-rooms FILE`. A kept room Metis did not list free is recorded as booked in every hour the capture publishes; it is never free, and an hour Metis did not publish stays unpublished. Rooms Metis lists keep the fresh data. A room that closes for good stays in the list until someone removes it by hand. To restore rooms an earlier rebuild already dropped, pass the old file: `git show bc1f0b4:data/rooms/UTM.json > old.json` then `rebuild-rooms --known-rooms old.json`.
- **An older room snapshot says so.** When a campus's snapshot ended before the current week, the day calendar shows "Snapshot from the week of …" instead of a date, and the classroom list and timetables carry a notice that hours may differ. UTM and St. George had been showing the week of 2026-10-19 with no such warning.
- **The weekly refresh survives a force-pushed main.** When `git pull --ff-only` fails, `scripts/weekly-refresh.mjs` fetches and resets to `origin/main`, but only from a clean checkout of `main` with no local merge commits and no commit that origin lacks. Otherwise it stops and says why.
- **Day calendar free-room chips** show the first 12, with a "Show all N" toggle.

### Automation
- **Daily staleness check** (`.github/workflows/snapshot-age.yml`): opens a "Room snapshot is stale" issue when the UTM or St. George snapshot ended more than 8 days ago, keeps its description up to date, comments only when the set of stale campuses changes, and closes it once both are current.
- **End-to-end tests no longer read the live data.** Playwright builds and serves a frozen copy in `tests/fixtures/data/` through `CLASS_FINDER_DATA_DIR`, which defaults to `data/`, so a data refresh cannot break them.

### Features
- **Day calendar view**: one grid per campus showing every room against every published hour for the day. Green = free, red = booked, gray = not published. Access via the "Day calendar" button next to the campus tabs, or `#/day/UTM`. Addresses the feedback: "is there a way to see everything in one giant day calendar per campus?". St. George shows "availability not published yet" while the University is not releasing it.

### Data
- **robots.txt and sitemap.xml**: allow all crawlers, point to sitemap. SEO basics for the organic growth push.

## [0.4.0] — 2026-10-21

### Data

- **The 1 PM hole was ours, not the University's.** The Classroom Space
  Database's own time selector omits 13:00, and the first capture iterated
  that selector - so the snapshot could never contain 1 PM, and the app
  reported the missing hour as a fact about the University. The server
  publishes 13:00 perfectly well: `POST /space/index.php` with
  `time_par=13` returns real rows, and `duration=2` renders a window of
  `01:00 PM -> 03:00 PM`, which can only exist if 13:00 is a real hour.
  The timetable agrees - 774 UTM classes start at 1 PM, more than at 2 PM.
  The snapshot was recaptured for the current week with 13:00 included, and
  the published band is now 07:00-20:00 with no gap.
- **`uoft-scraper rebuild-rooms`**: the timetable and the space database
  have different clocks, so a new week of room occupancy no longer means
  refetching 370 pages of the catalogue. The command keeps the committed
  catalogue and replaces only the rooms and the snapshot provenance, and it
  refuses to run if the dataset's own numbers do not add up.
- **St. George classroom availability.** The University does not publish it
  as availability - it publishes it as a booking form. The "Preferred Room"
  list of the recognised-student-group booking portal is repopulated from a
  date, the hours and an expected attendance, and answers with the rooms
  that are free in that slot. The app asks the same question once per hour
  for every day of the week: 50 St. George rooms across eleven buildings,
  with their free and busy hours. The question has a trap in it - the
  portal only returns rooms that *seat* the attendance it is given - so the
  capture asks for one and reads the capacity out of the same reply.
- **The rooms are stored one file per campus**, each with the provenance of
  the source it came from, because the source is not the same for every
  campus: Mississauga publishes a classroom space database, St. George
  publishes the booking portal's room list, Scarborough publishes its rooms
  through the Registrar's schedule service.
- **`scripts/auth-lsm-cookies.mjs`**: the sign-on's session cookie is a
  browser *session* cookie, so it does not survive the browser closing and
  the profile cannot keep it. The capture needs it as a cookie jar, so the
  helper signs in, writes the jar to the home directory and exits. Nothing
  is typed by the script and no password is written down.
- **The St. George classroom inventory.** UofT Space Management publishes
  every classroom of every St. George building, with the number of students
  it seats. The app now lists all **334 of them in 40 buildings**
  (`data/classrooms/UTSG.json`), refreshed by
  `node scripts/fetch-utsg-classrooms.mjs`.
- **Where the University publishes room occupancy was searched for, not
  assumed.** The Mississauga space database is the only open source of
  room-level availability. The St. George "Calendar of Availability"
  application has been withdrawn, the Scarborough classroom calendar is
  behind a UTORid login, the St. George empty-classroom finder is a mobile
  application with no public feed, and the campus map has no schedule
  endpoint. Section 2.4 of the report records every source that was checked.

### Application

- **The repetition is gone.** Every class row used to end with "Room not
  published" and every classroom card with "Not published" - the same
  sentence 65 times on one screen, which reads as an error rather than as a
  fact about the source. It is said once now, in the banner and the course
  view, and a room is shown only when the source has one.
- **The published band is described honestly.** It reads "7:00 AM - 8:00 PM"
  now - one continuous run, because the 1 PM hole was in the capture and not
  in the source. Before that fix it had to be split around a gap that was
  never real.
- **A busy room says when it is free next.** "Booked until 11:00 AM" was
  wrong: it named the end of the current hour, not the time the room
  actually frees. A room booked from ten to one reads "Free next at 1:00 PM",
  and a room with no free hour left in the day says so.
- **The weekly grid lines up with itself.** The hour labels carried a
  negative margin that quietly took eight pixels off every hour row, so
  they drifted eight pixels an hour away from the blocks and the now-line
  - by 4:54 PM, an hour. The lift is a transform now, so it cannot change
  the layout.
- **The rooms are ordered by when they free.** The one that is free now
  comes first, then the one that frees soonest, then the rooms with no
  known free hour left in the day.
- **The snapshot date is dated once**, in the footer, instead of on every
  view.
- **How busy every building is right now**, on every campus, with the
  busiest buildings first. It is the closest published thing to "is there
  space here" on the campuses where the University publishes no occupancy.
- **The St. George tab now shows real classrooms** - the building's
  classrooms and their capacities - instead of only a class schedule.
- **The Scarborough tab has its real classrooms too** - 71 of them in 10
  buildings, from the IITS classroom specifications: room number, capacity,
  room type, features and accessibility.
- **The building order control is gone.** The buildings are ordered by how
  many classes they have, as they always were.

### Engineering

- **Find another section.** The University publishes every section of every
  course - MAT223H1 has seventy-six of them - and the app now shows them.
  Name the days and the hours you can attend and the sections that fit come
  first; a section that meets on two days with different times is scored per
  meeting, and says which of them clashes.
- **A room for the times you need.** One window control answers both
  questions: which section of a course can I take, and which room is free.
  Name the days and the hours and the buildings answer for that window
  instead of for right now - the room cards, the counts and the class list
  all follow it. With no window, everything keeps its current meaning.
- **Scarborough classroom occupancy.** The Registrar's classroom schedule
  service answers without a login, and returns every Scarborough room's
  week booked to the half hour, with the course code and instructor in each
  booked cell: 94 rooms across eleven buildings, refreshable with one
  command. The service publishes half hours and the app shows hours, so a
  booked half hour makes its hour booked - the app never claims a room is
  free for an hour it is not.
- 185 tests across three layers: 47 pytest, 109 Vitest, 29 Playwright.

## [0.3.0] — 2026-10-20

The project becomes a real application: the data pipeline is rewritten and
proven complete, the UI is rebuilt in Next.js, and the whole thing is
covered by an automated test pyramid.

### Data

- **Rewrote the scraper.** The previous version computed the page count from
  the page size it *requested*; the API caps pages at 20 rows regardless, so
  it fetched 148 of the 370 pages that exist and wrote 2,960 of 7,383 course
  rows while reporting success. The new client derives the page count from
  the rows it actually receives, asserts `fetched == total`, detects
  duplicate rows, and fails loudly instead of writing a partial dataset.
- **The catalogue is now complete**: 7,383 course rows → 21,408 class
  meetings, all 8 faculties, 3 campuses.
- **The dataset is stored one file per campus key** (`data/campus/<KEY>.json`).
  The app fetches one campus at a time, so serving the whole catalogue cost
  8.3 MB before the first pixel. The default campus now costs **83 KB over
  the wire**; St. George, the largest, costs 229 KB. `npm run data:size`
  measures the gzipped size of each payload and fails the build if the
  default campus crosses 150 KB.
- **Rooms are never invented.** The timetable API publishes an empty
  `buildingRoomNumber` for all 22,659 meeting times, so the room field is
  `null` and the interface says "room not published". The previous version
  guessed room numbers from a hard-coded table.
- **Course codes are verbatim.** `course.code` already contains the course
  and section (`ISP100H5`); the old code appended the session letter and
  produced labels like `ISP100H5F`.
- **Campus comes from `course.campus`**, not from the faculty list.
- **42 more buildings named.** Names come from Cobalt, U of T's own open-data
  project, and were only accepted when the campus it records matches the
  campus of the timetable classes that meet there. 21,238 of 21,408 meetings
  now carry a real building name.
- The Metis weekday is derived from the ISO date, and the hour the space
  database omits (13:00) is reported as *unknown*, never as *free*.
- The filter funnel is measured rather than remembered: 22,659 meeting
  times published, 12 dropped as cancelled sections, 1,007 with no physical
  building, 232 the API repeated, 21,408 kept. `uoft-scraper funnel` prints
  it, `meta.filterFunnel` records it, and `verify` checks that it adds up.

### Application

- The static single-file UI was ported faithfully into the Next.js app, with
  real state instead of DOM mutation.
- The class list **no longer hides half the timetable**: it is scoped to a
  term with a visible Fall/Winter toggle, and every count states its term.
- Classroom availability is explained in **one banner** instead of repeated
  on every room card, and distinguishes "not published" from "occupied".
  Outside the published hours the app says so, instead of showing 65 cards
  that all read "unknown" and looking like a closed campus.
- The building picker shows the busiest few and moves the rest into a
  dropdown, which matters on St. George's 68 buildings.
- Every classroom now says how many are free in its building, and each class
  row carries that count.
- Search, room status and the weekly timetable are pure functions in
  `src/components/lib/schedule.ts`.

### Engineering

- 99 tests across three layers: 39 pytest, 45 Vitest, 15 Playwright.
- Four CI jobs on GitHub Actions. None of them touches the UofT API.
- `npm run data:verify` checks the dataset's invariants, including that the
  per-campus files add up to the totals and that no meeting carries a room
  the source did not publish.
- `npm run data:size` enforces the payload budget in transferred bytes.
- MIT licence, contribution guide, code of conduct and security policy.

### Accessibility

- **WCAG 2.1 AA**, checked by `@axe-core/playwright` against the classroom
  list, a course timetable, a classroom timetable and St. George. The build
  fails on any violation.
- The room cards, the timetable blocks and the logo were `<div onClick>`:
  clickable, but invisible to the keyboard and to a screen reader. They are
  buttons now, with an accessible name.
- The muted grey used for secondary text was 3.8:1 against the panel
  background, under the 4.5:1 that AA requires for small text. It is 7.1:1
  now.
- Every interactive element draws a visible focus ring, and the weekly
  grid's sideways scroll is focusable and labelled rather than a trap.

### Earlier

- [0.2.0] — Next.js 16 scaffold, Tailwind v4, the first port of the UI.
- [0.1.0] — The original static page and the first scraper.

[Unreleased]: https://github.com/Adz1x/class_finder/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/Adz1x/class_finder/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/Adz1x/class_finder/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/Adz1x/class_finder/releases/tag/v0.1.0
