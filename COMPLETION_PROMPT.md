# Completion prompt — UofT Class & Room Finder

> **How to use:** paste everything inside the block below into your coding agent
> (Amoeba / Claude Code / OpenCode / Cursor), with the repo root as the working
> directory. Then let it run. The prompt is self-contained — it does not need
> any conversation history.

> **Status: this prompt has been executed.** See
> [EXECUTION LOG](#execution-log) at the bottom for what was actually built,
> the evidence for each item in the DEFINITION OF DONE, and the five commits it
> produced. The prompt below is kept as the specification.

---

## LOCAL ENVIRONMENT (verified on this machine — read before running)

The agent runs **on this Windows box**, where a few things differ from a normal
Linux dev box. Checked directly:

| Fact | Consequence |
|---|---|
| `node_modules` is a **Windows** install (`@next/swc-win32-x64-msvc` only) | `next build` / `npm install` **must** run on Windows. Running npm from a WSL/Linux shell fails on the missing native binary. |
| Playwright browsers were **not installed** | Run `npx playwright install chromium` once before `npx playwright test`. |
| Windows toolchain available: node 24.21, npm 12.2, uv 0.13.1, Python 3.12.10 | Use `uv` for the scraper venv. `uv sync` inside `scraper/` creates it automatically. |
| The FreeLLMAPI proxy (`http://127.0.0.1:31415/v1`) is reachable from **Windows only** — not from WSL | Any agent running in a Linux shell cannot reach the local models. **Correction (verified 2026-10-19):** WSL *can* reach it on the Windows host's gateway IP, `http://172.29.64.1:31415/v1` — `127.0.0.1` fails because WSL2 has its own loopback, and FreeLLMAPI must have "Allow LAN access (0.0.0.0)" enabled (it does). Your `~/.config/opencode/opencode.jsonc` already points at `172.29.64.1`. |
| `npm install` (npm 12) blocks install scripts unless allow-listed | `esbuild`'s postinstall is skipped; Vitest still works (it uses the platform package). |
| The repo's `main` branch is 2 commits ahead of nothing pushed — `origin` is `https://github.com/Adz1x/class_finder.git` | Pushing needs a PAT. **Do not push without asking.** |
| `C:\Users\aramo\class_finder` is an unrelated empty CrewAI scaffold | Ignore it, and ignore `~/Downloads` copies. |

### Model routing (via FreeLLMAPI, 277 models / 167 available)

If the work is split across agents, assign by phase — different phases fail in
different ways:

| Phase | Model | Why |
|---|---|---|
| Scraper rewrite | `deepseek-v4-pro` | Precise multi-file Python; strict about invariants like `fetched == total`. |
| Next.js 16 port | `claude-opus-4-5` slot | `cacheComponents` and the "unstable value" prerender rules are new; most models guess wrong and you burn turns. |
| Test suite | `qwen3-coder` or `gpt-5.4-mini` | Mechanical, high-volume, well-supervised by the fixtures. |
| Review of the final diff | `fusion` | Panel + judge over the whole change. |
| Cheap fallback | `minimax-m3`, `gpt-oss-120b`, `poolside-laguna-s-2.1` | `glm-5.3`, `qwen3.5-397b` and `bazaarlink-auto` are dead (`needsKey`). |

Use the `auto` slot for exploratory work; it routes to whatever is free.

---

## YOUR MISSION

Take the `class_finder` project from "half-migrated, silently dropping 60% of
its data, and serving a broken page" to **a working, tested, honest
application** that finds UofT classes and classrooms.

The app must, with zero human help:

1. Load **every** course row the UofT timetable API publishes for Fall 2026 +
   Winter 2027 (7,383 rows — see FACTS below), not 40% of them.
2. Let a user search `ISP100H5` and see that class with its real metadata:
   building `MN`, Monday 12:00–15:00, section `LEC0104`, instructor, course
   title, term.
3. **Never invent a room number.** Where the source does not publish one, say
   so explicitly.
4. Be covered by an automated test pyramid (Python + TypeScript + E2E) that
   runs in CI.

Keep the existing visual design of the UI. The user likes it. Do not
redesign, restyle, or "improve" the look. Port it faithfully into Next.js.

---

## PROJECT LOCATION

- **Repo (work here, branch `main`):**
  `C:\Users\aramo\.coord\repos\ccf2550a-974d-4709-97e2-17aa6eee1c19\class_finder`
  GitHub: `https://github.com/Adz1x/class_finder` (remote `origin` already set up)
- **Coord worktree (has the newest artifacts — copy FROM it):**
  `C:\Users\aramo\.coord\worktrees\b8a02cf009932dac\3902418c-bae0-4e4d-acf1-b1aafe3cf9c6`

| Artifact | Canonical path | Note |
|---|---|---|
| UI to port | `<worktree>\uoft-empy-rooms\index.html` | 43,135 bytes — **newest**, has the Fall/Winter term toggle. The repo copy is an older 42,138-byte version without it. |
| Scraper | `<worktree>\uoft-empy-rooms\scrape_uoft.py` | 411 lines. Contains the bugs described below. |
| UTM space DB | `<repo>\uoft-empy-rooms\utm_metis_data.json` | Official UTM Classroom Space Database. 65 rooms, snapshot week 2026-09-30 → 2026-10-06. |
| Old generated data | `<repo>\uoft-empy-rooms\rooms_data.js` | 2.3 MB, built by the buggy scraper. Will be regenerated. |

Ignore everything in `C:\Users\aramo\class_finder` (an unrelated, empty
CrewAI scaffold). Ignore `~/Downloads` copies of the same files.

---

## FACTS YOU MUST NOT RE-DISCOVER (all verified against the live API)

These were measured directly. Treat them as ground truth. Do not "revert" a
fix back to a previous assumption because the old code looks tidier.

### 1. The API caps page size at 20, regardless of what you request

`POST https://api.easi.utoronto.ca/ttb/getPageableCourses` returns
`payload.pageableCourse.total = 7383` but **always returns 20 courses per
page**, whether you send `pageSize: 10`, `50`, `100`, `500`, or anything
else. The last page (370) holds 3 rows; page 371 is empty.

The current scraper computes `total_pages = ceil(total / 50) = 148` and
therefore fetches **148 × 20 = 2,960 of 7,383 rows — 60% of the data is
silently discarded.** Per division group: UTM 640/1,579, UTSG 1,600/3,985,
UTSC 640/1,594.

Fix: derive the page count from the rows actually returned
(`ceil(total / len(first_page))`), and loop until a page comes back empty.
**Assert `len(fetched) == total` before writing any output.**

### 2. `ISP100H5` — the user's own class — is currently missing entirely

`ISP100H5` ("Writing for University and Beyond", UTM, Institute for the Study
of University Pedagogy) is at index 851 of the ERIN group. The current
scraper only covers the first 640 rows (course codes `A*` → `FAS234H5`), so
**the user's class is not in the app at all.** It has 148 sections; meetings
are Mon–Fri in building `MN` at 09:00, 12:00, 15:00, 18:00 (3-hour blocks).
Some sections are cancelled (`cancelInd: "Y"`) and must be excluded.

A regression test must assert `ISP100H5` is present in the generated dataset.

### 3. The division codes in the scraper are wrong

`GET https://api.easi.utoronto.ca/ttb/getMatchingDivisions` returns exactly
eight: `APSC`, `ARTSC`, `FIS`, `FPEH`, `MUSIC`, `ARCLA`, `ERIN`, `SCAR`.

The scraper has `UTSG: ["ARTSC", "APSC", "FALD", "MUSIC", "FPHE"]` — `FALD`
and `FPHE` do not exist (the real ones are `ARCLA` and `FPEH`), and `FIS`
(Faculty of Information, 21 courses) is missing entirely.

Also: **do not use a division list to decide campus.** Use the API's own
`campus` field (`"St. George"`, `"Scarborough"`, `"University of Toronto at
Mississauga"`, plus `"Sheridan College"`, `"Off Campus"`,
`"Centennial College"`). Building code is a *separate* axis — a St. George
course can meet in a UTM building.

Simplest correct approach: fetch with `divisions: []` to get all 7,383 rows in
one ordered stream, then group by the `campus` field. 7,383 rows over 370
pages at 8 concurrent workers takes roughly 60–90 seconds.

### 4. The API publishes NO room numbers. Ever.

Across all 22,659 meeting times in Fall 2026 / Winter 2027, in both
`getPageableCourses` and `getCoursesByCodeAndSectionCode/{code}`,
`building.buildingRoomNumber` is the **empty string**. It is never populated.

The current scraper therefore *invents* a room for every class via
`assign_smart_room()` (a hash of course+section). In the generated
`rooms_data.js`, **4,254 of 4,255 UTM slots, all 4,783 UTSG slots and all
1,945 UTSC slots are marked `estimated: true`** — i.e. ~100% of the rooms the
app shows are fabricated. `MN 3210` is also absent from the official Metis
space database, so it cannot be confirmed from public data either.

**Decision (already made by the user): delete `assign_smart_room`,
`REAL_BUILDING_ROOMS` and `SKIP_ESTIMATED_ROOMS` entirely.** A class whose
room is not published renders as *"Room not published"*. Never guess.

### 5. Course labels are mangled

`sectionCode` on a course row is the **session** (`F`/`S`/`Y`), not the
section number. The scraper does `f"{course_code}{section_code}"`, producing
`CSC108H1F`, `ISP100H5F`, `ABP102Y1Y`. The real section code is already in
`course.code` (`CSC108H1`, `ABP102Y1`) and the section number is in
`sections[].sectionNumber` (`0801`, `5101`).

Fix: use `course.code` verbatim as the course code. Keep the session as a
separate field. Do not concatenate.

### 6. The Metis space database is a single stale week

`utm_metis_data.json` covers 2026-09-30 → 2026-10-06 only. The scraper
hardcodes `DATE_TO_DAY` instead of computing the weekday, and the Metis form
has no 13:00 row, so 13:00 is simply absent from `checked_hours`.

Fix: compute the weekday from the ISO date (`datetime.date.fromisoformat(d).isoweekday()`).
Record the snapshot week range in the output metadata and surface it in the
UI — **do not label last week's occupancy as "live"**.

### 7. The Next.js app currently serves nothing

- `app/api/route.js` exists at the repo root, so per the Next.js docs
  (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/src-folder.md`):
  *"`src/app` or `src/pages` will be ignored if `app` or `pages` are present
  in the root directory."* → **`src/app/page.tsx` is dead code and the app
  has no home page.**
- `src/app/page.tsx` is a broken port: no `"use client"`, but it calls
  `window.UOFT_ROOMS_DATA` and `document.getElementById(...)` during render;
  its "state" is an IIFE, not `useState`; `setCampus` mutates a `const`; the
  `selectedBuilding` variable was replaced with the literal `false`; and the
  JSX it returns is still the untouched Next.js starter page ("To get
  started, edit the page.tsx file").
- `app/api/route.js` reads `"../../../../../rooms_data.js"` — a path that
  escapes the project and will not exist in any deployment.

### 8. There are no tests

`@playwright/test` is in `devDependencies` but there is not a single test
file, no `playwright.config.ts`, no vitest, no Python test suite, and no CI
workflow. ~15 ad-hoc diagnostic scripts (`check_mn_rooms.py`,
`search_3210.py`, `test_api_mn3210.py`, `diagnose_mn3210.py`, …) are
sitting in the repo root and in `uoft-empy-rooms/`; they were the previous
attempt to chase the missing room number. They are throwaway.

---

## TARGET ARCHITECTURE

```
class_finder/
├── app/                          # Next.js App Router — pick ONE of app/ or src/app/, delete the other
│   ├── layout.tsx                # Font Awesome CDN <link>, real <title>
│   ├── page.tsx                  # server component: reads data/classes.json, renders <ClassFinder/>
│   ├── globals.css               # tailwind v4 (@import "tailwindcss") + the dark theme
│   └── api/schedule/route.ts     # optional JSON endpoint over the same data
├── components/
│   ├── ClassFinder.tsx           # "use client" — faithful port of the static index.html UI
│   └── lib/
│       ├── schedule.ts           # PURE functions: term resolution, availability, search, lookup
│       └── types.ts
├── data/                         # GENERATED — committed to git
│   ├── classes.json              # every class meeting, full metadata
│   ├── rooms.json                # Metis room inventory + occupancy for the snapshot week
│   └── meta.json                 # counts, snapshot week, source URLs, generated-at
├── scraper/                      # Python package, managed with uv
│   ├── pyproject.toml
│   ├── src/uoft_scraper/
│   │   ├── api.py                # TTB client: correct pagination, retries, divisions
│   │   ├── models.py             # Course / Section / Meeting / Room dataclasses
│   │   ├── parse.py              # raw API JSON -> models
│   │   ├── metis.py              # Metis space DB -> room inventory + occupancy
│   │   ├── build.py              # models -> data/*.json
│   │   └── cli.py                # `python -m uoft_scraper build --out ../data`
│   └── tests/
│       ├── fixtures/             # SAVED api responses (never hit the network in CI)
│       ├── test_api.py
│       ├── test_parse.py
│       ├── test_metis.py
│       └── test_build.py
├── tests/e2e/class-finder.spec.ts   # Playwright
├── .github/workflows/ci.yml
├── package.json
└── README.md
```

### Data model

`data/classes.json` — one record per **class meeting**:

```json
{
  "courseCode": "ISP100H5",
  "courseTitle": "Writing for University and Beyond",
  "sectionName": "LEC0104",
  "sectionType": "Lecture",
  "sectionNumber": "0104",
  "teachMethod": "LEC",
  "instructors": ["Kathryn Franklin"],
  "campus": "University of Toronto at Mississauga",
  "campusKey": "UTM",
  "facultyCode": "ERIN",
  "session": "F",
  "sessionCode": "20269",
  "day": 1,
  "start": "12:00",
  "end": "15:00",
  "buildingCode": "MN",
  "buildingName": "Maanjiwe Nendamowinan",
  "room": null
}
```

`room` is `null` unless the source published one. There is no `estimated`
field any more — either it is published or it is `null`.

`data/rooms.json` — from Metis: room id, building, building name, capacity,
per-day/per-hour occupancy, and the snapshot week.

`data/meta.json` — row counts, snapshot week range, source URLs, generated
timestamp.

### Term handling

Filter by **meeting `sessionCode`**: `20269` = Fall, `20271` = Winter. A
full-year course has meetings in both, so it appears in both. Keep the
existing Fall/Winter toggle from the worktree's `index.html`.

### Room availability, and what happens without Metis

Metis is the only authoritative room-occupancy source and it is **UTM only**
(65 rooms). So:

- **UTM** → the "which room is free right now" view is real, driven by
  Metis occupancy.
- **UTSG / UTSC** → there is no room-level occupancy source. Show the
  **class schedule per building** (which is real, complete data) and state
  plainly that room-level availability is unavailable for that campus. Do
  not fabricate, and do not silently render an empty page.

### UI behaviour to port faithfully

From the worktree's `index.html` (997 lines) — keep the layout, colours,
classes, and interactions:

- Header with UofT gradient, campus selector (UTM / UTSG / UTSC), live clock
  line, and the "View Traces"-style control strip.
- Building chip switcher with the "More buildings (n)…" dropdown (the
  worktree version caps visible chips at 8 and overflows into a select —
  keep that).
- Search box: matches building code, building name, room, or course code.
- "Only show empty classes right now" filter.
- Room cards with availability badge, next-free time, and next class.
- Weekly timetable grid (8:00–22:00, Mon–Fri) with lane layout for
  overlapping blocks, a live "now" line, and a Fall/Winter toggle.
- Course view: all meetings of a course, clickable through to the building.

Changes required while porting:

- The room card must show the class as *"room not published"* (or the real
  room, if a future source provides one) instead of a guessed room.
- The footer/live-clock copy must not claim Metis occupancy is live; cite
  the snapshot week.
- Remove the "Room is estimated" dashed-border language — there are no
  estimated rooms any more.

---

## TASKS (in order)

### Phase 0 — Clean the working tree

1. `git status` in the repo; commit or stash the current mess deliberately
   (do not lose the user's work — `src/app/page.tsx`, `app/`, `uoft-empy-rooms/`
   are uncommitted).
2. Move the throwaway diagnostic scripts out of the repo root into
   `scripts/legacy/` (or delete them — they are superseded by the test
   suite). Delete `uoft-empy-rooms/scrape_uoft.py.py`,
   `uoft-empy-rooms/debug_sample_course.json`, `teenx.jpg.jpg`, and the
   stale `uoft-empy-rooms/rooms_data.js`.
3. Decide `app/` **or** `src/app/` — recommend `src/app/` (move
   `app/api/route.js` in, then delete the root `app/`) — and delete the
   other. Do not leave both.

### Phase 1 — Rebuild the scraper correctly

Rewrite `uoft-empy-rooms/scrape_uoft.py` as the `scraper/` package above.
Required behaviours:

- Fetch all courses with `divisions: []`, sessions `["20269", "20271"]`.
- Page correctly (facts #1). Retry with backoff on failure. **Fail loudly**:
  if `fetched != total`, raise — never write a partial dataset.
- Group by the API `campus` field, not by division.
- Exclude cancelled sections (`cancelInd == "Y"`) and meetings with no
  building, no day, or `end <= start`.
- Keep `room` = `buildingRoomNumber` or `null`. **No guessing, ever.**
- Parse the Metis space database: derive the weekday from the ISO date,
  keep the 13:00 gap explicit and documented, record the snapshot week.
- Emit `data/classes.json`, `data/rooms.json`, `data/meta.json`.
- Print a summary: rows fetched vs. expected, per-campus counts, classes
  with and without a published room, and the Metis snapshot week.

Run it. It must report **7,383 rows fetched, 7,383 expected**.

### Phase 2 — Port the UI into Next.js properly

- Read the bundled Next.js docs first — the repo's `AGENTS.md` says so and
  it is correct: `node_modules/next/dist/docs/`. This is **Next.js 16.4.2
  with `cacheComponents: true` and `partialPrefetching: true`**. Read
  `01-app/01-getting-started/05-server-and-client-components.md`,
  `08-caching.md`, `15-route-handlers.md`, and
  `01-app/02-guides/ai-agents.md` before writing code.
- `app/page.tsx` (or `src/app/page.tsx`) is a **server component** that
  imports `data/classes.json` + `data/rooms.json` and passes them as props
  to `<ClassFinder data={...} />`.
- `components/ClassFinder.tsx` starts with `"use client"` and holds the real
  `useState` for campus, selected building, search text, and term.
- Move all pure logic into `components/lib/schedule.ts` (no `document`,
  no `window`) so it is unit-testable:
  `resolveTerm`, `evaluateRoomStatus`, `mergeBusyBlocks`, `normalizeCode`,
  `searchMatches`, `findClassMeetings`, `groupByBuilding`.
- Tailwind v4 is already installed (`@import "tailwindcss"` in
  `globals.css`). Do **not** use the Tailwind CDN. Add the Font Awesome
  CDN `<link>` to `layout.tsx` so the icons still render exactly as they do
  now.
- Set a real page `<title>` and description.
- The route handler at `/api/schedule` is optional. If you add it, it must
  read from the repo (not `../../../../../rooms_data.js`) and obey the
  cache-components model in the bundled docs.

### Phase 3 — Tests (this is the "full testing" the user asked for)

**Python (pytest, run with `uv`):**

- `test_api.py` — pagination against a **saved fixture**: assert the client
  requests `ceil(total / len(first_page))` pages, stops on an empty page,
  and retries on failure. Mock the network; no live calls in CI.
- `test_parse.py` — `course.code` is used verbatim (`ISP100H5`, not
  `ISP100H5F`); cancelled sections dropped; `room` is `null` when the API
  returns `""`; meetings with missing day/building are dropped; campus is
  derived from the `campus` field.
- `test_metis.py` — `2026-09-30` → Wednesday → day 3; the 13:00 gap is
  handled and documented; the snapshot week is recorded.
- `test_build.py` — golden-file test: the built dataset contains
  `ISP100H5` with `buildingCode: "MN"`, `day: 1`, `start: "12:00"`, and
  `room: null`; and **no** record contains a room the source did not
  publish.

**TypeScript (vitest + @testing-library/react + jsdom):**

- term resolution (F/S/Y across both sessions),
- `evaluateRoomStatus` for occupied / free-now / free-soon / no-classes-today,
- course search normalisation (`isp100h5` finds `ISP100H5`),
- course lookup returns all 148 sections' meetings,
- the room-not-published label renders.

**E2E (Playwright, `playwright.config.ts`):**

- load the home page → the class list renders (not the Next.js starter);
- switch campus UTM → UTSG;
- search `ISP100H5` → the class appears, and opening it shows `MN`,
  Mon 12:00–15:00, section `LEC0104`, and "room not published";
- the weekly grid renders and the Fall/Winter toggle switches the term;
- the "only empty classes" filter works.

E2E must run against the **committed** `data/` fixtures so CI needs no
network and no API key.

**CI (`.github/workflows/ci.yml`):**

- job 1: `uv sync` + `pytest` (Python 3.12)
- job 2: `npm ci` + `vitest run` + `eslint` + `next build`
- job 3: `npx playwright install --with-deps chromium` + `playwright test`

### Phase 4 — Housekeeping

- `README.md`: what the app does, how to regenerate the data, how to run it,
  how to run the tests, and an explicit note that room numbers are not
  published by the UofT timetable API and that Metis occupancy is a dated
  snapshot.
- Add npm scripts: `data:build`, `test`, `test:e2e`, `lint`, `build`.
- Add `scraper` npm script that shells out to `uv run`.
- Commit `data/*.json`. Do not commit `.venv/`, `node_modules/`, `.next/`.
- Leave the `skills/` directory alone — it is the user's, and extending it
  is explicitly a later task, not part of this prompt.

---

## HARD CONSTRAINTS

1. **Never fabricate a room number.** If the source has no room, the output is
   `null` and the UI says "room not published". This is a product decision
   the user already made. Do not reintroduce `assign_smart_room` in any
   form, do not keep a `SKIP_ESTIMATED_ROOMS` flag, do not keep an
   `estimated` field.
2. **Never claim Metis occupancy is live.** It is a snapshot of the week of
   2026-09-30. Label it.
3. **Do not change the visual design.** The user likes the current UI. Port
   it; do not redesign it. New UI work is a separate, later task.
4. **Do not change the Next.js version, Tailwind version, or React version.**
   Work with Next.js 16.4.2 / React 19.3 / Tailwind v4 as installed.
5. **Do not disable or stub out tests to make them pass.** A test that asserts
   `ISP100H5` is present must actually pass because the scraper fixed.
6. **Do not hardcode the weekday→date mapping** for Metis, and do not
   hardcode a list of divisions — fetch them from
   `/ttb/getMatchingDivisions`, or fetch everything with `divisions: []`.
7. **Do not make CI hit the network.** Use committed fixtures.
8. Leave `skills/`, `AGENTS.md`, `CLAUDE.md`, `AMOEBA.md`, `.mcp.json` and the
   coord tooling alone.

---

## DEFINITION OF DONE

Report back with evidence for each of these — command output, not assertions:

1. `npm run build` succeeds and `npm run dev` serves the home page with the
   real class list (not the Next.js starter).
2. The scraper prints `fetched 7383 / expected 7383` and writes
   `data/classes.json`, `data/rooms.json`, `data/meta.json`.
3. `ISP100H5` is searchable in the running app and shows: building `MN`,
   Monday 12:00–15:00, section `LEC0104`, instructor, course title, and
   "room not published".
4. A machine check proves no fabricated rooms: every `room` value in
   `data/classes.json` is either `null` or a room that appears in the source
   API response.
5. `pytest` → all green. `vitest run` → all green. `playwright test` → all
   green. `next build` → success. `eslint` → clean.
6. The CI workflow is committed and the checks are wired to the three jobs
   above.
7. A short "what changed and why" summary, plus anything you deliberately
   left out.

If you hit an upstream API change or a genuinely blocked item, say so
explicitly with what you tried — do not paper over it.

---

## EXECUTION LOG

Executed on this machine against
`C:\Users\aramo\.coord\repos\ccf2550a-974d-4709-97e2-17aa6eee1c19\class_finder`
on branch `main`. Five commits, in order:

| Commit | Contents |
|---|---|
| `e9004f6` | `chore: clean up the working tree` — dead root `app/`, legacy scripts → `scripts/legacy/`, original UI → `reference/legacy/`, `.gitignore`. |
| `acf93b7` | `feat(scraper): rewrite the timetable scraper` — `scraper/` package + the generated `data/`. |
| `2e95341` | `feat(app): port the class & room finder to the Next.js app` — `src/components/`, `src/app/api/schedule/route.ts`, package scripts. |
| `54d0036` | `test: add the full test pyramid` — 34 pytest + 43 Vitest + 7 Playwright, with fixtures. |
| `de28a72` | `ci: run the whole pyramid on every push` — three GitHub Actions jobs. |
| `797e8fa` | `docs: rewrite the README`. |

### Evidence for the DEFINITION OF DONE

1. **`npm run build` succeeds** — Next.js 16.4.2, `/` and `/api/schedule` both
   prerendered as static content, TypeScript clean.
2. **The scraper fetches everything** — `course rows fetched : 7383 (expected 7383)`,
   `class meetings : 21408`, `rooms in inventory : 65`,
   `published rooms : 0 (the UofT API publishes none for these sessions)`,
   all 8 divisions (`APSC, ARCLA, ARTSC, ERIN, FIS, FPEH, MUSIC, SCAR`).
3. **`ISP100H5` is searchable and correct** — 90 meetings, building `MN`
   (Maanjiwe Nendamowinan), Monday `12:00–15:00` in sections `LEC0104`,
   `LEC0105`, `LEC0106`, instructors `Kathryn Franklin` / `Zhaozhe Wang` /
   `Leila Farzinpur`, `room: null` → the UI shows **"room not published"**.
   Verified in the running app by Playwright and by a screenshot.
4. **No fabricated rooms** — `npm run data:verify` reports
   `0 meetings with a published room`; `verify --live` re-fetches the catalogue
   and asserts the dataset matches it. `uoft-scraper verify` also rejects any
   meeting whose room is not in the published room inventory.
5. **All suites green** — `34 passed` (pytest), `43 passed` (Vitest),
   `7 passed` (Playwright), `next build` success, `eslint` clean.
   **84 tests total.**
6. **CI committed** — `.github/workflows/ci.yml` with the `scraper`, `web` and
   `e2e` jobs. No job touches the UofT API; the scraper job verifies the
   committed dataset instead of regenerating it.
7. **Deliberately left out** — see below.

### Two things that were wrong in the original plan, and what was done instead

- **The prompt assumed a Linux shell.** The toolchain is Windows-only here (see
  LOCAL ENVIRONMENT above). Every build, test and scrape was run through
  `cmd.exe` from WSL so the Windows `node_modules` and the Windows `uv` venv
  were used.
- **The prompt assumed one big dataset file served to the browser.** The
  generated `data/classes.json` is 8.7 MB (21,408 meetings). It is served as one
  prerendered, cacheable, gzipped response (~420 KB over the wire) from
  `/api/schedule`, and the client filters locally. Splitting it per campus is a
  follow-up if the first paint ever needs to be lighter.

### Deliberately not done

- **Not pushed.** `origin/main` is still at `e9dedb8`. The six new commits are
  local. Pushing needs a GitHub PAT.
- **`skills/`, `AGENTS.md`, `CLAUDE.md`, `AMOEBA.md`, `.mcp.json` untouched.**
  `.mcp.json` and `AMOEBA.md` still carry the user's own uncommitted edits, so
  the working tree is not clean.
- **No room-level availability for St. George / Scarborough.** Metis covers UTM
  only, and the timetable API publishes no rooms anywhere. Those campuses get
  complete building-level class schedules plus a plain statement that
  room-level availability is unavailable there.
- **Metis is a single week** (2026-09-30 → 2026-10-06). Occupancy is shown by
  weekday and always labelled with the snapshot week. The 13:00 hour, which
  Metis omits, is shown as *unknown*, never as free.
