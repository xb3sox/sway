import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../..",
);
const SOURCES = ["apps/web/src", "apps/extension/src", "packages/ui/web/src"];

/** Rendered in the browser only: opened by a click, or after a request. */
const NEVER_IN_SERVER_PAGE = new Set([
  "apps/extension/src/modules/yovlo/components/panel/prefs.tsx",
  "apps/web/src/modules/admin/organizations/organization/members/update-member-role.tsx",
  "apps/web/src/modules/admin/users/user/accounts/set-password.tsx",
  "apps/web/src/modules/admin/users/user/actions/ban.tsx",
  "apps/web/src/modules/auth/form/two-factor/backup-code.tsx",
  "apps/web/src/modules/auth/form/two-factor/totp.tsx",
  "apps/web/src/modules/organization/create-organization.tsx",
  "apps/web/src/modules/organization/members/update-member-role.tsx",
  "apps/web/src/modules/user/settings/security/edit-password.tsx",
  "apps/web/src/modules/user/settings/security/require-password.tsx",
  "apps/web/src/modules/user/settings/security/two-factor/totp/totp.tsx",
]);

const files = SOURCES.flatMap((source) =>
  readdirSync(path.join(root, source), { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(tsx|html)$/.test(file) && !/\.test\./.test(file))
    .map((file) => path.posix.join(source, file.replaceAll("\\", "/"))),
)
  .map((file) => ({ file, code: readFileSync(path.join(root, file), "utf8") }))
  .filter(({ code }) => /<form\b|formMethod/.test(code));

describe("every form with user input", () => {
  it("is found by this test", () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it.each(files)("$file names its method", ({ code }) => {
    const forms = code.match(/<form\b/g) ?? [];
    // Props may hold `=>`, so look right after the tag, where it is written.
    const named = code.match(
      /<form\b(?:\s+(?:ref=\{ref\}|key="\w+"|id="[\w-]+"))*\s+method="post"/g,
    );
    expect(named ?? []).toHaveLength(forms.length);
    expect(code).not.toMatch(/formMethod/);
  });

  it.each(files.filter(({ file }) => !NEVER_IN_SERVER_PAGE.has(file)))(
    "$file keeps early input",
    ({ code }) => {
      expect(code).toMatch(/useEarly(?:Input|Text)\(/);
      expect(code).toMatch(/<form\b\s+ref=\{ref\}/);
    },
  );
});
