import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Text checks, no YAML parser: these scripts have no dependencies.
const read = (name) =>
  readFileSync(
    new URL(`../../../.github/workflows/${name}`, import.meta.url),
    "utf8",
  ).replaceAll("\r\n", "\n");

const publishing = read("publish-extension.yml");
const e2e = read("e2e-extension.yml");

const job = (name) =>
  publishing.match(new RegExp(`^  ${name}:\\n(?:(?: {4}.*)?\\n)+`, "m"))?.[0] ??
  "";

void test("publish waits for the extension e2e tests of the same commit", () => {
  assert.match(e2e, /^  workflow_call:/m);
  // A local path runs the called workflow at the caller's commit.
  assert.match(job("e2e"), /uses: \.\/\.github\/workflows\/e2e-extension\.yml/);
  assert.match(job("publish"), /needs: \[version, tests, e2e\]/);
});

void test("publish runs only on main, after every gate succeeded", () => {
  const condition = job("publish").match(/^    if: >-\n((?: {6}.*\n)+)/m)?.[1];

  assert.deepEqual(condition?.trim().split(/\s*&&\s*/), [
    "github.ref == 'refs/heads/main'",
    "needs.version.result == 'success'",
    "needs.tests.result == 'success'",
    "needs.e2e.result == 'success'",
  ]);
});

void test("a failing gate cannot be ignored", () => {
  assert.doesNotMatch(publishing, /continue-on-error|always\(\)|cancelled\(\)/);
  assert.doesNotMatch(e2e, /continue-on-error/);
});

// In a called workflow `github.workflow` is the caller's name, so without its
// own prefix this group equals the one in tests.yml and they cancel each other.
void test("e2e does not share a concurrency group with the unit tests", () => {
  assert.match(e2e, /^  group: e2e-extension-\$\{\{ github\.workflow \}\}/m);
});
