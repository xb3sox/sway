// Conventional Commits enforcement. Usage:
//   node tooling/scripts/src/commit-msg.mjs <path-to-commit-msg-file>
// Merge/revert/fixup/squash subjects are exempt; everything else must match
// `type(scope)!: subject` with a known type.
import { readFileSync } from "node:fs";

const TYPES = [
  "feat",
  "fix",
  "chore",
  "docs",
  "style",
  "refactor",
  "perf",
  "test",
  "build",
  "ci",
  "revert",
];
const EXEMPT = [/^Merge /, /^Revert /, /^fixup! /, /^squash! /];
const SUBJECT = new RegExp(`^(${TYPES.join("|")})(\\([^)]+\\))?!?: .+$`);

const file = process.argv[2];
if (!file) {
  console.error("commit-msg: missing commit message file argument");
  process.exit(2);
}

const firstLine = (
  readFileSync(file, "utf8")
    .replace(/^\uFEFF/, "")
    .split("\n")[0] ?? ""
).trim();

if (EXEMPT.some((re) => re.test(firstLine))) process.exit(0);

if (!SUBJECT.test(firstLine)) {
  console.error(
    `\ncommit-msg: invalid commit subject:\n  "${firstLine}"\n` +
      `\nRequired format: type(scope)?: subject` +
      `\nAllowed types:   ${TYPES.join(", ")}` +
      `\nExamples:        feat(web): add referral page` +
      `\n                 fix(api): fail closed on missing webhook secret\n` +
      `\nBypass needs explicit user approval (git commit --no-verify).`,
  );
  process.exit(1);
}
