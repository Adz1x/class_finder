# Plan — completing class_finder

**Status: complete.** Repo: `C:\Users\aramo\.coord\repos\ccf2550a-974d-4709-97e2-17aa6eee1c19\class_finder`
(GitHub `Adz1x/class_finder`, branch `main`).

Toolchain runs on **Windows** (`cmd.exe` from WSL): node 24.21, npm 12.2,
next 16.4.2, uv 0.13.1, Python 3.12.10. `node_modules` is a Windows install
(`swc-win32-x64-msvc`) — never run npm from the WSL shell.

## Phase A — clean the tree ✅ `e9004f6`
- [x] Copy newest artifacts from the coord worktree (`index.html` 43,135 B with
      the Fall/Winter toggle, `scrape_uoft.py` 411 lines)
- [x] Move ~20 throwaway diagnostic scripts to `scripts/legacy/` (+ README)
- [x] Delete `app/api/route.js` (root `app/` shadowed `src/app/` → dead page)
- [x] Delete the broken `src/app/page.tsx` port, `scrape_uoft.py.py`,
      `debug_sample_course.json`, `teenx.jpg.jpg`, stale `rooms_data.js`, empty `repos/`
- [x] Keep the original UI in `reference/legacy/index.html`
- [x] `.gitignore`: `.venv/`, `__pycache__/`, pytest + Playwright artefacts
- [x] Commit

## Phase B — scraper ✅ `acf93b7`
- [x] `scraper/` uv package: `api.py`, `parse.py`, `metis.py`, `build.py`, `cli.py`
- [x] Pagination derived from rows returned; `fetched == total` asserted (7383/7383)
- [x] All 8 divisions; campus from `course.campus`
- [x] `course.code` verbatim; `room` = published value or `null`; **no guessing**
- [x] Metis weekday from the ISO date; 13:00 gap reported as unknown
- [x] Emit `data/{classes,rooms,meta}.json` + `npm run data:verify`
- [x] pytest suite (34 tests) + committed fixtures

## Phase C — Next.js app ✅ `2e95341`
- [x] `src/app/layout.tsx`, `page.tsx`, `globals.css`
- [x] `src/components/ClassFinder.tsx` ("use client"), `WeeklySchedule.tsx`
- [x] `src/components/lib/schedule.ts` — pure logic
- [x] `src/app/api/schedule/route.ts` — prerendered static
- [x] Next 16 fixes: dropped `"type": "commonjs"`; clock read in an effect
      (Cache Components rejects `new Date()` during prerender)
- [x] Faithful visual port; rooms show "room not published"

## Phase D — tests ✅ `54d0036`
- [x] pytest (34) — pagination, labels, cancelled, Metis weekday, 13:00 gap
- [x] Vitest + Testing Library (43) — logic and components
- [x] Playwright (7) — against the production build
- [x] `npx playwright install chromium` (was not installed)

## Phase E — CI, docs, ship ✅ `de28a72`, `797e8fa`
- [x] `.github/workflows/ci.yml` — 3 jobs, fixtures only, no network
- [x] README rewritten
- [x] **84 tests green**: 34 + 43 + 7, build success, eslint clean
- [x] Screenshots reviewed (list / course / room views)
- [ ] **Push to `origin`** — waiting on the user's go-ahead (needs a GitHub PAT)

## Model routing (via FreeLLMAPI 127.0.0.1:31415, Windows-reachable only)
| Phase | Model | Why |
|---|---|---|
| B scraper rewrite | `deepseek-v4-pro` | precise multi-file Python, strict about invariants |
| C Next.js 16 port | `claude-opus-4-5` slot | `cacheComponents` is unfamiliar to most models |
| D tests | `qwen3-coder` / `gpt-5.4-mini` | mechanical, high-volume |
| Review | `fusion` | panel + judge over the final diff |
| Cheap fallback | `minimax-m3` / `gpt-oss-120b` | dead: `glm-5.3`, `qwen3.5-397b` (needsKey) |

## Known follow-ups (not blocking)
- Per-campus dataset split if the 420 KB gzipped payload ever needs trimming.
- `data/` is 8.7 MB in git; regenerating it diffs badly. Consider a release
  artifact + a checksum instead.
- Room-level availability for UTSG/UTSC would need a source UofT does not
  currently publish.
