// Merge gate. GitHub Free private repos have no branch protection or required
// checks, so this script is the gate, and agents merge only through it.
// Usage: node tooling/scripts/src/merge-pr.mjs <pr> [--policy-ok]
// It refuses unless, on the PR's exact head commit:
//   - every commit status context in .gate-checks is green (a missing one fails),
//   - no other check failed (Actions jobs GitHub never started don't count),
//   - a "codex-review: approve <head sha>" comment by the repo owner's login is on the PR,
//   - the branch contains current main and main does not move before the merge
//     (one merge at a time per machine, via a lock in the git common dir),
//   - gate policy files are untouched, unless the owner passes --policy-ok.
import { execFileSync } from "node:child_process";
import { closeSync, openSync, readFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const POLICY =
  // Root package.json and turbo.json define the commands that earn local-ci.
  /^(\.github\/|\.gate-checks$|\.claude\/|\.worktreeinclude$|lefthook\.yml$|package\.json$|turbo\.json$|tooling\/scripts\/src\/(agent-guard|merge-pr|signoff|no-main-push|secrets)\.mjs$|AGENTS\.md$|CONSTRAINTS\.md$)/;
// GitHub's annotation when an Actions job was never started (billing lock).
const NOT_STARTED = /job was not started/i;
const LOCK_STALE_MS = 10 * 60 * 1000;

const gh = (...args) => execFileSync("gh", args, { encoding: "utf8" }).trim();
const gitCommonDir = () =>
  execFileSync(
    "git",
    ["rev-parse", "--path-format=absolute", "--git-common-dir"],
    {
      encoding: "utf8",
    },
  ).trim();
const ghJson = (...args) => JSON.parse(gh(...args) || "null");
const refuse = (why) => {
  console.error(`REFUSE: ${why}`);
  process.exit(1);
};

const [pr, flag] = process.argv.slice(2);
if (!/^\d+$/.test(pr ?? "")) {
  console.error(
    "usage: node tooling/scripts/src/merge-pr.mjs <pr> [--policy-ok]",
  );
  process.exit(2);
}
const policyOk = flag === "--policy-ok";

const required = readFileSync(".gate-checks", "utf8")
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"));
if (!required.length) refuse(".gate-checks lists no checks");

const repo = gh(
  "repo",
  "view",
  "--json",
  "nameWithOwner",
  "-q",
  ".nameWithOwner",
);
const view = ghJson(
  "pr",
  "view",
  pr,
  "--json",
  "headRefOid,headRefName,isDraft,mergeable,state,baseRefName,comments",
);
const sha = view.headRefOid;
console.log(`pr #${pr} head ${sha} mergeable=${view.mergeable}`);

if (view.state !== "OPEN") refuse(`PR is ${view.state}`);
if (view.isDraft) refuse("PR is a draft");
if (view.baseRefName !== "main")
  refuse(`base is ${view.baseRefName}, not main`);
if (view.mergeable !== "MERGEABLE") refuse(`mergeable=${view.mergeable}`);

// Agents post under the owner's login; nobody else's comment counts.
const owner = repo.split("/")[0];
const approved = view.comments.some(
  (c) =>
    c.author?.login === owner &&
    c.body.trim() === `codex-review: approve ${sha}`,
);
if (!approved) refuse(`no "codex-review: approve ${sha}" comment on the PR`);

// One merge at a time across this machine's worktrees, so two sessions can't
// both pass the main check below against the same base.
const lock = join(gitCommonDir(), "merge-pr.lock");
const takeLock = () => {
  try {
    closeSync(openSync(lock, "wx"));
    return true;
  } catch {
    return false;
  }
};
if (!takeLock()) {
  const age = (() => {
    try {
      return Date.now() - statSync(lock).mtimeMs;
    } catch {
      return Infinity;
    }
  })();
  if (age < LOCK_STALE_MS)
    refuse(`another merge holds ${lock}; retry in a minute`);
  rmSync(lock, { force: true });
  if (!takeLock()) refuse(`another merge holds ${lock}; retry in a minute`);
}
process.on("exit", () => rmSync(lock, { force: true }));

const mainSha = () =>
  gh("api", `repos/${repo}/branches/main`, "--jq", ".commit.sha");
const base = mainSha();
// The exact pair being merged: captured main vs the approved head. Renames list
// previous_filename too, so a moved policy file still counts.
// Projected server-side: the full response (patches) can overflow the buffer.
const compare = ghJson(
  "api",
  `repos/${repo}/compare/${base}...${sha}`,
  "--jq",
  "{behind_by, files: [.files[] | {filename, previous_filename}]}",
);
if (compare.behind_by !== 0)
  refuse(
    `branch is ${compare.behind_by} commit(s) behind main; merge main first`,
  );
if (compare.files.length >= 100)
  refuse("100+ files changed; the owner merges it");
const policy = compare.files
  .flatMap((f) => [f.filename, f.previous_filename])
  .filter((path) => path && POLICY.test(path));
if (policy.length && !policyOk)
  refuse(
    `changes gate policy files, the owner merges it:\n  ${policy.join("\n  ")}`,
  );

// Required names are commit statuses only (local-ci is posted by pre-push), so a
// check run can't stand in for one. Every page, newest first: the first seen
// per context is its latest.
/** @type {Map<string, string>} */
const statuses = new Map();
for (const line of gh(
  "api",
  "--paginate",
  `repos/${repo}/commits/${sha}/statuses?per_page=100`,
  "--jq",
  ".[] | [.context, .state] | @json",
)
  .split("\n")
  .filter(Boolean)) {
  const [context, state] = JSON.parse(line);
  if (!statuses.has(context)) statuses.set(context, state);
}
// All runs (not GitHub's default latest-per-name), so same-named runs from
// different suites don't hide each other; within one suite a rerun replaces
// the run it reran.
/** @type {Map<string, { name: string, state: string, id: number }>} */
const latestRun = new Map();
for (const line of gh(
  "api",
  "--paginate",
  `repos/${repo}/commits/${sha}/check-runs?filter=all&per_page=100`,
  "--jq",
  ".check_runs[] | {id, name, suite: .check_suite.id, state: (.conclusion // .status)} | @json",
)
  .split("\n")
  .filter(Boolean)) {
  const run = JSON.parse(line);
  const key = `${run.suite}/${run.name}`;
  if ((latestRun.get(key)?.id ?? -1) < run.id) latestRun.set(key, run);
}
const checkRuns = [...latestRun.values()];

let failed = false;
for (const name of required) {
  const state = statuses.get(name);
  if (state === "success") console.log(`ok:      ${name}`);
  else {
    console.error(
      `${state ? "FAILED" : "MISSING"}: ${name}${state ? ` -> ${state}` : ""}`,
    );
    failed = true;
  }
}

const neverStarted = (id) =>
  ghJson("api", `repos/${repo}/check-runs/${id}/annotations`).some((a) =>
    NOT_STARTED.test(a.message),
  );
const isGreen = (state) => ["success", "skipped", "neutral"].includes(state);
for (const [name, state] of statuses) {
  if (required.includes(name) || isGreen(state)) continue;
  console.error(`FAILED:  ${name} -> ${state}`);
  failed = true;
}
for (const { name, state, id } of checkRuns) {
  if (isGreen(state)) continue;
  if (state === "failure" && neverStarted(id)) {
    console.log(`ignored: ${name} (Actions job never started)`);
    continue;
  }
  console.error(`FAILED:  ${name} -> ${state}`);
  failed = true;
}
if (failed) refuse("checks not satisfied");

// main may have moved while checks were read; re-check as late as possible.
if (mainSha() !== base)
  refuse("main moved during the checks; merge main and re-run");

gh("pr", "merge", pr, "--merge", "--match-head-commit", sha);
console.log(`merged: #${pr} -> main`);
// The head branch is left in place: GitHub has no delete-if-unchanged for refs.
