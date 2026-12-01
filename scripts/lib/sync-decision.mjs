/**
 * What the weekly refresh does when `git pull --ff-only` fails.
 *
 * A force-pushed main leaves this checkout holding commits that origin also
 * has under different hashes, so it cannot fast-forward although nothing here
 * would be lost by moving to origin's history. Only that case is reset; the
 * rest is left for a person.
 */

const lines = (output) => output.split("\n").filter((line) => line.trim());

/**
 * Whether `git reset --hard origin/main` would lose nothing.
 *
 * `git cherry` skips merge commits, so they are asked for separately: a merge
 * can carry changes of its own that no listed commit shows.
 *
 * @param {object} state
 * @param {string} state.branch `git rev-parse --abbrev-ref HEAD`
 * @param {string} state.status `git status --porcelain`
 * @param {string} state.cherry `git cherry origin/main HEAD`
 * @param {string} state.merges `git rev-list --merges origin/main..HEAD`
 * @returns {{ reset: boolean, reason: string }}
 */
export function decideSync({ branch, status, cherry, merges }) {
  const keep = (reason) => ({ reset: false, reason });

  if (branch.trim() !== "main") {
    return keep(`the checkout is on "${branch.trim()}", not main`);
  }
  const changed = lines(status).length;
  if (changed) {
    return keep(`the working tree is not clean (${changed} changed or untracked path(s))`);
  }
  const missing = lines(cherry).filter((line) => line.startsWith("+")).length;
  if (missing) {
    return keep(`${missing} local commit(s) are not in origin/main`);
  }
  if (lines(merges).length) {
    return keep("there are local merge commits, which cannot be compared by patch");
  }
  return {
    reset: true,
    reason: "the working tree is clean and every local commit is already in origin/main",
  };
}
