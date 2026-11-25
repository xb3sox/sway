// Secrets scanner - zero-dependency, deterministic. Rule: no
// credentials in tracked files. CI mode: --all. Hook mode: file args from
// lefthook {staged_files}. Allowlist: secrets-allowlist.json (path-scoped).
// Known limitation: env-var READS are excluded, so a hardcoded fallback after
// `process.env.X ?? "literal"` on the same line is not flagged — such leaks
// need review (or gitleaks) to catch.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, "../../..");
const allowlistPath = join(scriptDir, "../secrets-allowlist.json");

const PATTERNS = [
  {
    id: "aws-access-key",
    pattern: /AKIA[0-9A-Z]{16}/,
    hint: "AWS access key id",
  },
  {
    id: "private-key",
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    hint: "embedded private key",
  },
  {
    id: "api-key-sk",
    pattern:
      /\bsk-(?:live|test|proj|ant|svcacct|None|org)-[A-Za-z0-9_-]{16,}\b/,
    hint: "provider API key (sk-… with prefix)",
  },
  {
    id: "api-key-sk-legacy",
    pattern: /\bsk-[A-Za-z0-9]{20,}\b/,
    hint: "provider API key (legacy sk- form)",
  },
  {
    id: "github-token",
    pattern:
      /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,}\b/,
    hint: "GitHub token",
  },
  {
    id: "slack-token",
    pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/,
    hint: "Slack token",
  },
  {
    id: "google-api-key",
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/,
    hint: "Google API key",
  },
  {
    id: "db-url-credentials",
    // User part allows empty so password-only URLs are covered too.
    pattern:
      /\b(?:postgres(?:ql)?|mysql2?|mongodb(?:\+srv)?|mssql|redis|amqp):\/\/[^:\s"'/@]*:[^@\s"'/]+@/,
    hint: "database URL with embedded credentials",
  },
  {
    id: "generic-secret-assignment",
    // Name-suffix match (not \b) so JWT_SECRET / CLIENT_SECRET / *_API_KEY hit;
    // quotes optional so shell-style assignments are covered too. Negative
    // lookahead excludes env-var READS (process.env.X, env.X, import.meta.env.X)
    // whose "value" is just the variable name itself.
    pattern:
      /[A-Za-z0-9_-]*(?:secret|api[_-]?key|token|password)[A-Za-z0-9_-]*\s*[:=]\s*["']?(?!(?:[\w$]+\.)+env\.|env\.)[A-Za-z0-9+/_=.-]{32,}/i,
    // Cheap pre-test keeps the leading [A-Za-z0-9_-]* from going quadratic on
    // word-character-heavy lines.
    prefilter: /secret|api[_-]?key|token|password/i,
    hint: "long literal assigned to a secret-like name",
  },
];

const MAX_FILE_BYTES = 1_000_000;

function loadAllowlist() {
  if (!existsSync(allowlistPath)) return [];
  try {
    const parsed = JSON.parse(readFileSync(allowlistPath, "utf8"));
    return Array.isArray(parsed.files) ? parsed.files : [];
  } catch {
    console.error(`secrets: unreadable allowlist at ${allowlistPath}`);
    process.exit(2);
  }
}

function isAllowed(allowlist, relPath) {
  return allowlist.some((entry) => {
    if (entry.path !== relPath) return false;
    if (entry.until && new Date(entry.until) < new Date()) return false;
    return true;
  });
}

function listTrackedFiles() {
  // -z avoids core.quotePath C-quoting of non-ASCII filenames.
  return execFileSync("git", ["ls-files", "-z"], {
    cwd: repoRoot,
    encoding: "utf8",
  })
    .split("\0")
    .filter(Boolean);
}

// Hook mode scans the staged blob (what will be committed), not the working
// tree, so a credential that is staged but edited away on disk is still caught.
function readTarget(absPath, relPath) {
  if (!scanAll) {
    try {
      return execFileSync("git", ["show", `:${relPath}`], {
        cwd: repoRoot,
        encoding: "utf8",
        maxBuffer: MAX_FILE_BYTES * 2,
        stdio: ["ignore", "pipe", "ignore"],
      });
    } catch {
      // Not in the index (ad-hoc path): fall back to the file on disk.
    }
  }
  return readFileSync(absPath, "utf8");
}

function scanFile(absPath, relPath, out) {
  const lines = readTarget(absPath, relPath).split("\n");
  for (const { id, pattern, prefilter, hint } of PATTERNS) {
    for (let i = 0; i < lines.length; i++) {
      if (prefilter && !prefilter.test(lines[i])) continue;
      if (pattern.test(lines[i])) {
        out.push({ relPath, line: i + 1, id, hint });
      }
    }
  }
}

const args = process.argv.slice(2);
const scanAll = args.includes("--all");
const targets = args.filter((a) => !a.startsWith("--"));

if (!scanAll && targets.length === 0) {
  console.error(
    "secrets: no files given. Usage:\n" +
      "  secrets.mjs <files…>   scan specific files (lefthook mode)\n" +
      "  secrets.mjs --all      scan every tracked file (CI mode)",
  );
  process.exit(2);
}

// Targets are repo-relative (lefthook {staged_files}) or absolute (ad-hoc).
function resolveTargets() {
  if (scanAll) return listTrackedFiles();
  return targets
    .map((f) => (isAbsolute(f) ? relative(repoRoot, f) : f))
    .filter((rel) => existsSync(resolve(repoRoot, rel)));
}

const files = resolveTargets();
if (files.length === 0) process.exit(0);

const allowlist = loadAllowlist();
const findings = [];
const skipped = [];

for (const relPath of files) {
  const normalized = relPath.replaceAll("\\", "/");
  if (isAllowed(allowlist, normalized)) continue;
  const abs = resolve(repoRoot, normalized);
  try {
    if (!existsSync(abs)) continue;
    if (statSync(abs).size > MAX_FILE_BYTES) {
      skipped.push(normalized);
      continue;
    }
    scanFile(abs, normalized, findings);
  } catch {
    // Unreadable or binary-ish file: skipped silently; size skips report below.
  }
}

if (skipped.length > 0) {
  console.error(
    `secrets: skipped ${skipped.length} file(s) over ${MAX_FILE_BYTES} bytes (not scanned):`,
  );
  for (const s of skipped) console.error(`  skipped (size): ${s}`);
}

if (findings.length > 0) {
  console.error("secrets: potential credentials found\n");
  for (const f of findings) {
    console.error(`  ${f.relPath}:${f.line}  [${f.id}] ${f.hint}`);
  }
  console.error(
    "\nFix: remove the credential, move it to .env (gitignored), or add a justified entry to tooling/scripts/secrets-allowlist.json.",
  );
  process.exit(1);
}

console.log(
  `secrets: clean (${files.length} file${files.length === 1 ? "" : "s"} scanned)`,
);
