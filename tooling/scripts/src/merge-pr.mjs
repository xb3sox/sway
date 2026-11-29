// Merge gate. GitHub Free private repos have no branch protection or required
// checks, so this script is the gate, and agents merge only through it.
// Usage: node tooling/scripts/src/merge-pr.mjs <pr> [--policy-ok]
// It refuses unless, on the PR's exact head commit:
//   - every context in .gate-checks is green (a missing one fails),
//   - no other check failed (Actions jobs GitHub never started don't count),
//   - a "codex-review: approve <head sha>" comment is on the PR,
//   - the branch contains current main and main does not move before the merge,
//   - gate policy files are untouched, unless the owner passes --policy-ok.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const POLICY =
  /^(\.github\/|\.gate-checks$|\.claude\/|\.worktreeinclude$|lefthook\.yml$|tooling\/scripts\/src\/(agent-guard|merge-pr|signoff|no-main-push|secrets)\.mjs$|AGENTS\.md$|CONSTRAINTS\.md$)/;
// GitHub's annotation when an Actions job was never started (billing lock).
const NOT_STARTED = /job was not started/i;

const gh = (...args) => execFileSync("gh", args, { encoding: "utf8" }).trim();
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
  "headRefOid,headRefName,isDraft,mergeable,state,baseRefName,files,comments",
);
const sha = view.headRefOid;
console.log(`pr #${pr} head ${sha} mergeable=${view.mergeable}`);

if (view.state !== "OPEN") refuse(`PR is ${view.state}`);
if (view.isDraft) refuse("PR is a draft");
if (view.baseRefName !== "main")
  refuse(`base is ${view.baseRefName}, not main`);
if (view.mergeable !== "MERGEABLE") refuse(`mergeable=${view.mergeable}`);

if (view.files.length >= 100) refuse("100+ files changed; the owner merges it");
const policy = view.files.map((f) => f.path).filter((p) => POLICY.test(p));
if (policy.length && !policyOk)
  refuse(
    `changes gate policy files, the owner merges it:\n  ${policy.join("\n  ")}`,
  );

const approved = view.comments.some((c) =>
  c.body.trim().startsWith(`codex-review: approve ${sha}`),
);
if (!approved) refuse(`no "codex-review: approve ${sha}" comment on the PR`);

const mainSha = () =>
  gh("api", `repos/${repo}/branches/main`, "--jq", ".commit.sha");
const base = mainSha();
const behind = gh(
  "api",
  `repos/${repo}/compare/${base}...${sha}`,
  "--jq",
  ".behind_by",
);
if (behind !== "0")
  refuse(`branch is ${behind} commit(s) behind main; merge main first`);

// Latest result per context: commit statuses (local-ci) and check runs.
/** @type {Map<string, { state: string, id?: number }>} */
const results = new Map();
const statuses = ghJson("api", `repos/${repo}/commits/${sha}/status`).statuses;
for (const s of statuses) results.set(s.context, { state: s.state });
const runs = gh(
  "api",
  "--paginate",
  `repos/${repo}/commits/${sha}/check-runs?per_page=100`,
  "--jq",
  ".check_runs[]",
)
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line));
for (const r of runs)
  results.set(r.name, { state: r.conclusion ?? r.status, id: r.id });

let failed = false;
for (const name of required) {
  const state = results.get(name)?.state;
  if (state === "success") console.log(`ok:      ${name}`);
  else {
    console.error(
      `${state ? "FAILED" : "MISSING"}: ${name}${state ? ` -> ${state}` : ""}`,
    );
    failed = true;
  }
}

const neverStarted = (id) =>
  id !== undefined &&
  ghJson("api", `repos/${repo}/check-runs/${id}/annotations`).some((a) =>
    NOT_STARTED.test(a.message),
  );
for (const [name, { state, id }] of results) {
  if (required.includes(name)) continue;
  if (["success", "skipped", "neutral"].includes(state)) continue;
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
// Not `--delete-branch`: it also touches the local checkout, which fails in a worktree.
try {
  gh("api", "-X", "DELETE", `repos/${repo}/git/refs/heads/${view.headRefName}`);
} catch {
  console.log(`note: branch ${view.headRefName} not deleted`);
}
