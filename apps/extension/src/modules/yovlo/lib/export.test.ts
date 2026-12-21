import { describe, expect, it } from "vitest";

import { APP_KEYS, EXPORT_KEYS, toExport } from "./export";
import { CONSENT_KEY, KEYS } from "./storage";

const SECRET = "sk-very-secret";

describe("toExport", () => {
  it("contains every storage key, and no AI key", () => {
    const raw: Record<string, unknown> = Object.fromEntries(
      EXPORT_KEYS.map((k) => [k, { k }]),
    );
    raw[KEYS.settings] = {
      openaiKey: SECRET,
      providers: { openai: { key: SECRET, keySet: true, model: "m" } },
    };

    const out = toExport(raw, 7);

    expect(Object.keys(out.data).sort()).toEqual(
      [...Object.values(KEYS), CONSENT_KEY, ...APP_KEYS].sort(),
    );
    expect(out.exportedAt).toBe(7);
    expect(out.data[KEYS.settings]).toEqual({
      providers: { openai: { keySet: true, model: "m" } },
    });
    expect(JSON.stringify(out)).not.toContain(SECRET);
  });

  it("keeps unset keys as null", () => {
    expect(toExport({}, 1).data[KEYS.goal]).toBeNull();
  });
});
