import { mergeConfig } from "vitest/config";
import { WxtVitest } from "wxt/testing/vitest-plugin";

import baseConfig from "@workspace/vitest-config/base";

export default mergeConfig(baseConfig, {
  plugins: [WxtVitest()],
});
