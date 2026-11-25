// pre-push guard: main moves only through reviewed PRs.
// Git feeds "<local_ref> <local_sha> <remote_ref> <remote_sha>" lines on stdin.
// Recovery bypass: ALLOW_MAIN_PUSH=1.
import { readFileSync } from "node:fs";

const input = readFileSync(0, "utf8");
const targetsMain = input
  .split("\n")
  .some((line) => line.trim().split(/\s+/)[2] === "refs/heads/main");

if (targetsMain && process.env.ALLOW_MAIN_PUSH !== "1") {
  console.error("REFUSE: direct push to main. Push a branch and open a PR.");
  process.exit(1);
}
