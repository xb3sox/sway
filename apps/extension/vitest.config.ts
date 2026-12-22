import { mergeConfig } from "vitest/config";
import { WxtVitest } from "wxt/testing/vitest-plugin";

import baseConfig from "@workspace/vitest-config/base";

export default mergeConfig(baseConfig, {
  plugins: [WxtVitest()],
  // tsconfig keeps JSX for WXT; tests importing shared .tsx (flags) need it compiled.
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    coverage: {
      // CONSTRAINTS.md → Coverage. Raise these, never lower them.
      thresholds: {
        lines: 72,
        "src/modules/yovlo/lib/engine.ts": { lines: 80 },
        "src/modules/yovlo/lib/sync.ts": { lines: 80 },
      },
    },
  },
});
