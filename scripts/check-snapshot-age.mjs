/**
 * Raises, updates or closes the "Room snapshot is stale" issue from the
 * committed data/rooms/*.json files.
 *
 *   node scripts/check-snapshot-age.mjs             # needs gh and a token
 *   node scripts/check-snapshot-age.mjs --dry-run   # report only, change nothing
 *
 * Run daily by .github/workflows/snapshot-age.yml.
 */
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ISSUE_TITLE, issueAction, staleReport, staleSnapshots } from "./lib/snapshot-age.mjs";
import { isoLocal } from "./lib/week.mjs";

const ROOMS = resolve(import.meta.dirname, "..", "data", "rooms");
const DRY_RUN = process.argv.includes("--dry-run");

function gh(...args) {
  const result = spawnSync("gh", args, { encoding: "utf-8" });
  if (result.status !== 0) {
    throw new Error(
      `gh ${args.slice(0, 2).join(" ")} failed: ${result.error?.message ?? result.stderr}`,
    );
  }
  return result.stdout;
}

/** The number of the open issue with exactly this title, or null. */
function findOpenIssue() {
  const issues = JSON.parse(
    gh(
      "issue", "list", "--state", "open", "--limit", "100",
      "--search", `in:title "${ISSUE_TITLE}"`,
      "--json", "number,title",
    ),
  );
  return issues.find((issue) => issue.title === ISSUE_TITLE)?.number ?? null;
}

const today = isoLocal(new Date());
const snapshots = readdirSync(ROOMS)
  .filter((name) => name.endsWith(".json"))
  .map((name) => JSON.parse(readFileSync(join(ROOMS, name), "utf-8")));

for (const { campus, weekStart, weekEnd } of snapshots) {
  console.log(`${campus}: week of ${weekStart}, ends ${weekEnd}`);
}

const stale = staleSnapshots(snapshots, today);
const report = stale.length ? staleReport(stale, today) : "";

if (DRY_RUN) {
  console.log(stale.length ? `\n${report}` : "\nNothing watched is stale.");
  process.exit(0);
}

const openIssue = findOpenIssue();
const action = issueAction(stale.length, openIssue);

if (action === "create") {
  console.log(gh("issue", "create", "--title", ISSUE_TITLE, "--body", report).trim());
} else if (action === "comment") {
  gh("issue", "comment", String(openIssue), "--body", report);
  console.log(`commented on issue #${openIssue}`);
} else if (action === "close") {
  gh(
    "issue", "close", String(openIssue),
    "--comment", `As of ${today}, the watched room snapshots are current again.`,
  );
  console.log(`closed issue #${openIssue}`);
} else {
  console.log("Nothing watched is stale and no issue is open.");
}
