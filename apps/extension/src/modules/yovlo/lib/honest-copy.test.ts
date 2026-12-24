import { describe, expect, it } from "vitest";

import ar from "../../../../../../packages/i18n/src/translations/ar/extension.json" with { type: "json" };
import en from "../../../../../../packages/i18n/src/translations/en/extension.json" with { type: "json" };
import es from "../../../../../../packages/i18n/src/translations/es/extension.json" with { type: "json" };

/** Promises the brand guide bans, in the panel's three languages. */
const BANNED =
  /better matches|unlock|mejores matches,|desbloque|مطابقات أفضل|فتح قفل/i;

const LOCALES = [
  ["en", en, /ban your account/, /anonymous/i, /linked to your account/],
  ["es", es, /bloquear tu cuenta/, /anónim/i, /vinculado a tu cuenta/],
  ["ar", ar, /يحظره/, /مجهول/, /يُربط بحسابك/],
] as const;

describe.each(LOCALES)(
  "honest panel copy (%s)",
  (_, copy, ban, anonymous, linked) => {
    it("promises no better matches and unlocks nothing", () => {
      expect(JSON.stringify(copy)).not.toMatch(BANNED);
    });

    it("says on the welcome step that Tinder may ban the account", () => {
      expect(copy.onb.tinderDesc).toMatch(ban);
    });

    // The code sends the account id with usage stats once signed in.
    it("says usage stats are linked to the account, never anonymous", () => {
      expect(copy.settings.usageDesc).not.toMatch(anonymous);
      expect(copy.settings.usageDesc).toMatch(linked);
    });
  },
);
