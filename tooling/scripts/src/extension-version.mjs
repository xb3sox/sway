// Fails when apps/extension/package.json#version is not above the last
// `ext-v*` git tag, so a forgotten bump never wastes a store review.
// Prints the release tag (`ext-v<version>`) on success; with a file argument
// (Actions: "$GITHUB_OUTPUT") also appends `tag=` and `last=` to it. Usage:
//   node tooling/scripts/src/extension-version.mjs [output-file]
// Needs the tags fetched (actions/checkout with fetch-depth: 0).
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const PREFIX = "ext-v";
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

export function checkExtensionVersion(version, tags) {
  const current = parse(version);
  if (!current) {
    return { ok: false, reason: `version "${version}" is not x.y.z` };
  }

  const tag = `${PREFIX}${version}`;
  const last = tags
    .filter((t) => t.startsWith(PREFIX))
    .map((t) => ({ tag: t, parts: parse(t.slice(PREFIX.length)) }))
    .filter((t) => t.parts)
    .sort((a, b) => compare(b.parts, a.parts))[0];

  if (!last) return { ok: true, tag, last: null };

  const order = compare(current, last.parts);
  if (order === 0) {
    return {
      ok: false,
      reason: `${version} is already released (${last.tag}); bump apps/extension/package.json#version`,
    };
  }
  if (order < 0) {
    return {
      ok: false,
      reason: `${version} is not above the last release ${last.tag}; bump apps/extension/package.json#version`,
    };
  }
  return { ok: true, tag, last: last.tag };
}

function parse(version) {
  const match = SEMVER.exec(version);
  return match ? match.slice(1).map(Number) : null;
}

function compare(a, b) {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { version } = JSON.parse(
    readFileSync("apps/extension/package.json", "utf8"),
  );
  const tags = execFileSync("git", ["tag", "--list", `${PREFIX}*`], {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
  const result = checkExtensionVersion(version, tags);

  if (!result.ok) {
    console.error(`extension-version: ${result.reason}`);
    process.exit(1);
  }
  console.error(
    `extension-version: ${version} > ${result.last ?? "no release yet"}`,
  );
  console.log(result.tag);
  const outputFile = process.argv[2];
  if (outputFile) {
    appendFileSync(
      outputFile,
      `tag=${result.tag}\nlast=${result.last ?? ""}\n`,
    );
  }
}
