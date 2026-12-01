# End-to-end dataset

A frozen copy of the parts of `data/` the app reads: `meta.json`, `campus/`,
`rooms/` and `classrooms/`, taken on 2026-11-30. Playwright points the web
server here through `CLASS_FINDER_DATA_DIR` (see `playwright.config.ts`), so a
data refresh cannot change what the tests see.

Do not refresh these files along with `data/`. The tests pin the clock and name
rooms and hours from these weeks (Mississauga and St. George: 2026-10-19;
Scarborough: 2026-11-30). Replace them only when the data's shape changes, and
update the assertions in `tests/e2e/` in the same commit.
