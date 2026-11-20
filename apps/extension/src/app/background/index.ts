import { defineBackground } from "wxt/utils/define-background";

import { logger } from "@workspace/shared/logger";

const main = () => {
  logger.info("SWAY background service worker is running.");
};

export default defineBackground(main);
