/**
 * The weekly room refresh: one sign-in, the coming school week's rooms for
 * every campus.
 *
 *   npm run data:weekly              # sign in, refresh next week, commit here
 *   npm run data:weekly -- --push    # ...and push (pushing main deploys the site)
 *   npm run data:weekly -- --force   # refresh even when the week is already there
 *
 * 1. Brings this checkout up to date (git pull --ff-only), so the commit lands
 *    on top of the daily CI refreshes instead of beside them. If main was
 *    force-pushed and cannot fast-forward, the checkout is reset to origin/main,
 *    but only when it is on main, clean, and every local commit is already
 *    there (scripts/lib/sync-decision.mjs).
 *    Then stops with nothing to do when UTM and St. George already hold the
 *    coming school week. The scheduled task runs on Sunday evening and again on
 *    Monday and Tuesday, so a missed Duo approval is retried, and the runs after
 *    the first one that succeeds stop here without opening the sign-in.
 * 2. Opens the UofT sign-in (scripts/auth-session.mjs). Sign in and approve the
 *    Duo push; that is the only thing a person has to do.
 * 3. Runs scripts/refresh-data.mjs for the coming school week: next week on a
 *    Saturday or Sunday, this week on a weekday (so a Sunday run that Windows
 *    catches up on Monday still fills the week in progress). Scarborough,
 *    St. George and Mississauga, then the dataset checks. A campus whose session
 *    could not be saved is skipped and keeps its previous week; the campuses
 *    that did refresh are still committed, and the run ends INCOMPLETE (exit 3).
 * 4. Commits data/ if something other than meta.json's timestamp changed.
 * 5. Pushes only with --push.
 *
 * Every run appends to ~/uoft-classfinder-weekly.log.
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { decideSync } from "./lib/sync-decision.mjs";
import { isoLocal, weekFromArgs } from "./lib/week.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const LOG_FILE = join(homedir(), "uoft-classfinder-weekly.log");
const PUSH = process.argv.includes("--push");
// The coming school week: next week on a weekend, the current week on a weekday.
const WEEKEND = [0, 6].includes(new Date().getDay());
const WEEK_ARGS = WEEKEND ? ["--next-week"] : [];
const WEEK = isoLocal(weekFromArgs(WEEK_ARGS));

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  try {
    appendFileSync(LOG_FILE, `${line}\n`, "utf-8");
  } catch {
    // The log is a convenience; a refresh never fails because of it.
  }
}

function fail(message) {
  log(message);
  log("=== weekly refresh FAILED ===");
  process.exit(1);
}

/** Ends a run that did not fail. A skipped campus is not a finished week. */
let incomplete = false;
function finish() {
  log(
    incomplete
      ? "=== weekly refresh INCOMPLETE: a campus was skipped and keeps its previous week ==="
      : "=== weekly refresh done ===",
  );
  process.exit(incomplete ? 3 : 0);
}

function git(...args) {
  const result = spawnSync("git", args, { cwd: ROOT, encoding: "utf-8" });
  return {
    ok: result.status === 0,
    stdout: result.stdout ?? "",
    out: `${result.stdout ?? ""}${result.stderr ?? ""}`.trim(),
  };
}

/** Recovers from a failed fast-forward, or stops the run saying why it cannot. */
function resetToOrigin(pullOutput) {
  const stop = (why) =>
    fail(`git pull --ff-only failed and ${why}, so nothing was changed:\n${pullOutput}`);
  // stdout only: a warning on stderr is not a changed path or a commit.
  const read = (...args) => {
    const result = git(...args);
    if (!result.ok) stop(`git ${args.join(" ")} failed (${result.out})`);
    return result.stdout;
  };

  read("fetch", "origin");
  const decision = decideSync({
    branch: read("rev-parse", "--abbrev-ref", "HEAD"),
    status: read("status", "--porcelain"),
    cherry: read("cherry", "origin/main", "HEAD"),
    merges: read("rev-list", "--merges", "origin/main..HEAD"),
  });
  if (!decision.reset) stop(decision.reason);

  const before = read("rev-parse", "--short", "HEAD").trim();
  read("reset", "--hard", "origin/main");
  log(
    `git pull --ff-only failed; reset main from ${before} to origin/main because ${decision.reason}`,
  );
}

function node(script, args = [], options = {}) {
  log(`running: node ${script} ${args.join(" ")}`.trim());
  return spawnSync(process.execPath, [join(ROOT, script), ...args], {
    cwd: ROOT,
    stdio: "inherit",
    ...options,
  }).status;
}

log(`=== weekly refresh for the week of ${WEEK} ===`);

// 1. Up to date with origin.
const pull = git("pull", "--ff-only");
if (!pull.ok) resetToOrigin(pull.out);

// 1b. Nothing to do when the sign-on campuses already hold the week. Only they
//     need a person (Scarborough refreshes daily in CI), so this is what makes a
//     retry on Monday or Tuesday safe: it asks for Duo only while it is needed.
const SIGN_ON_CAMPUSES = ["UTM", "UTSG"];
function weekStartOf(campus) {
  try {
    return JSON.parse(readFileSync(join(ROOT, "data", "rooms", `${campus}.json`), "utf-8")).weekStart;
  } catch {
    return null; // missing or unreadable: not current
  }
}
if (!process.argv.includes("--force") && SIGN_ON_CAMPUSES.every((c) => weekStartOf(c) === WEEK)) {
  log(`UTM and St. George already hold the week of ${WEEK}; nothing to do (--force refreshes anyway)`);
  finish();
}

// 2. Sign in. 0: both sessions saved. 3: one saved, so its campus still runs.
const signIn = node("scripts/auth-session.mjs", [], { timeout: 25 * 60 * 1000 });
if (signIn !== 0 && signIn !== 3) fail("no UofT session was saved (sign-in not finished)");
if (signIn === 3) log("only one of the two sessions was saved; the other campus keeps its previous week");

// 3. Refresh next week and verify.
//    3: the campuses that ran are good, but one was skipped.
const refresh = node("scripts/refresh-data.mjs", WEEK_ARGS);
if (refresh === 3) incomplete = true;
else if (refresh !== 0) {
  git("restore", "--staged", "--", "data");
  git("restore", "--", "data");
  fail("the refresh or its checks failed; the data changes were discarded");
}

// 4. Commit real changes only. meta.json is stamped with the time on every
//    build, so a run where nothing else changed is not a change.
git("add", "-A", "--", "data");
const realChange = !git("diff", "--cached", "--quiet", "--", "data", ":(exclude)data/meta.json").ok;
if (!realChange) {
  git("restore", "--staged", "--", "data");
  git("restore", "--", "data");
  log("no room data changed; nothing to commit");
  finish();
}
const message = `data: weekly refresh for week of ${WEEK}`;
const commit = git("commit", "-m", message);
if (!commit.ok) fail(`git commit failed:\n${commit.out}`);
log(`committed: ${message}`);

// 5. Push only when asked. If CI pushed meanwhile, rebase once and retry.
if (PUSH) {
  let push = git("push");
  if (!push.ok) {
    const rebase = git("pull", "--rebase");
    if (!rebase.ok) fail(`push rejected and rebase failed; the commit is kept locally:\n${rebase.out}`);
    push = git("push");
  }
  if (!push.ok) fail(`git push failed; the commit is kept locally:\n${push.out}`);
  log("pushed");
} else {
  log("not pushed (run with --push to push)");
}
finish();
