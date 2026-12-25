import { afterEach, describe, expect, it, vi } from "vitest";

import { logger } from "..";

describe("logger", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(["info", "warn", "error", "debug"] as const)(
    "cleans everything it writes with %s",
    (level) => {
      const write = vi.spyOn(console, level).mockReturnValue();

      logger[level](
        "[waitlist] failed",
        new Error("insert\nparams: s3cret,sam@example.test"),
        { to: "sam@example.test" },
      );

      expect(write).toHaveBeenCalledExactlyOnceWith(
        "[waitlist] failed",
        expect.stringContaining("Error: insert"),
        { to: "<email>" },
      );
      expect(JSON.stringify(write.mock.calls)).not.toMatch(/s3cret|sam@/);
    },
  );
});
