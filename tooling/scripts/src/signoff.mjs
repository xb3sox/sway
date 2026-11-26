// Local CI sign-off (the basecamp/gh-signoff model): lefthook pre-push runs
// this only after format, lint, typecheck and test pass, and it marks the
// pushed commit with a green `local-ci` status. GitHub-hosted Actions can't
// start jobs on this account, so this status is the PR's check.
// Usage (from the hook): node signoff.mjs <remote url>, push refs on stdin.
import { execFileSync, spawn } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

const gitDir = git("rev-parse", "--git-dir");
const errorLog = `${gitDir}/local-ci-error.log`;
const snapshot = `${gitDir}/local-ci-head`;

/** HEAD's sha when nothing is modified or untracked, else "". */
const cleanHead = () =>
  git("status", "--porcelain", "--untracked-files=all")
    ? ""
    : git("rev-parse", "HEAD");

const post = async (repo, sha) => {
  let error = "";
  // The commit lands on GitHub only after the hook exits: retry for ~2 min.
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      execFileSync(
        "gh",
        [
          "api",
          `repos/${repo}/statuses/${sha}`,
          "-f",
          "state=success",
          "-f",
          "context=local-ci",
          "-f",
          "description=format, lint, typecheck, test passed locally",
        ],
        { stdio: ["ignore", "ignore", "pipe"] },
      );
      return;
    } catch (e) {
      error = String(e.stderr ?? e.message).trim();
      await new Promise((resolve) => setTimeout(resolve, 4000));
    }
  }
  appendFileSync(errorLog, `${repo}@${sha.slice(0, 8)}: ${error}\n`);
};

const signOff = () => {
  // A failed post runs after the hook exits; show it on the next push.
  if (existsSync(errorLog)) {
    console.warn(
      `local-ci: earlier sign-off failed (fine if that push was rejected):\n${readFileSync(errorLog, "utf8")}` +
        'Re-run: git commit --allow-empty -m "ci: re-run local-ci" && git push',
    );
    rmSync(errorLog);
  }

  const repo = /github\.com[:/]([^/]+\/[^/]+?)(\.git)?\/?$/.exec(
    process.argv[2] ?? "",
  )?.[1];
  if (!repo) return console.warn("local-ci: not a GitHub remote, skipping.");

  // The gates ran on this checkout: sign only if it was clean at the same
  // HEAD before they ran (`--snapshot`, rewritten every push), is still,
  // and HEAD is being pushed.
  const head = cleanHead();
  const before = existsSync(snapshot) ? readFileSync(snapshot, "utf8") : "";
  if (!head || head !== before) {
    return console.warn(
      "local-ci: checkout had uncommitted or untracked files, not signing off.",
    );
  }
  const pushed = readFileSync(0, "utf8")
    .split("\n")
    .some((line) => line.trim().split(/\s+/)[1] === head);
  if (!pushed)
    return console.warn("local-ci: HEAD is not being pushed, not signing off.");

  spawn(process.execPath, [import.meta.filename, "--post", repo, head], {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  }).unref();
  console.log(`local-ci: signing off ${head.slice(0, 8)} on ${repo}.`);
};

if (process.argv[2] === "--post") await post(process.argv[3], process.argv[4]);
else if (process.argv[2] === "--snapshot") writeFileSync(snapshot, cleanHead());
else signOff();
