import { mergeConfig } from "vitest/config";

import baseConfig from "@workspace/vitest-config/base";

export default mergeConfig(baseConfig, {
  // Workspace packages ship .tsx sources ("@workspace/i18n").
  oxc: { jsx: { runtime: "automatic" } },
  // The database tests share one Postgres, and its count of emails.
  test: { fileParallelism: false },
});
