import { mergeConfig } from "vitest/config";

import baseConfig from "@workspace/vitest-config/base";

export default mergeConfig(baseConfig, {
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    // Rendering only: no provider is called, so no API key is needed.
    env: { EMAIL_FROM: "YOVLO <hello@yovlo.test>", PRODUCT_NAME: "YOVLO" },
  },
});
