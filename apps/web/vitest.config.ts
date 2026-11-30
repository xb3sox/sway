import { fileURLToPath } from "node:url";
import { mergeConfig } from "vitest/config";

import baseConfig from "@workspace/vitest-config/base";

export default mergeConfig(baseConfig, {
  // Workspace packages ship .tsx sources ("@workspace/i18n").
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    alias: { "~": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
