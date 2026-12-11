import assert from "node:assert/strict";
import { test } from "node:test";

import { checkExtensionVersion } from "./extension-version.mjs";

void test("first release passes with no tags", () => {
  assert.deepEqual(checkExtensionVersion("0.4.0", []), {
    ok: true,
    tag: "ext-v0.4.0",
    last: null,
  });
});

void test("fails when the version equals the last ext-v tag", () => {
  const result = checkExtensionVersion("0.4.0", ["ext-v0.3.0", "ext-v0.4.0"]);
  assert.equal(result.ok, false);
  assert.match(result.reason, /0\.4\.0.*already released/);
});

void test("fails when the version is below the last tag", () => {
  const result = checkExtensionVersion("0.3.9", ["ext-v0.4.0"]);
  assert.equal(result.ok, false);
  assert.match(result.reason, /not above.*ext-v0\.4\.0/);
});

void test("compares numerically, not as strings", () => {
  const result = checkExtensionVersion("0.10.0", ["ext-v0.9.0", "ext-v0.2.0"]);
  assert.deepEqual(result, {
    ok: true,
    tag: "ext-v0.10.0",
    last: "ext-v0.9.0",
  });
});

void test("ignores tags that are not ext-v semver", () => {
  const result = checkExtensionVersion("0.4.1", [
    "v9.9.9",
    "ext-vnext",
    "ext-v0.4.0",
  ]);
  assert.deepEqual(result, { ok: true, tag: "ext-v0.4.1", last: "ext-v0.4.0" });
});

void test("rejects a version that is not x.y.z", () => {
  const result = checkExtensionVersion("0.4", []);
  assert.equal(result.ok, false);
  assert.match(result.reason, /not x\.y\.z/);
});
