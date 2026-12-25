import { logger as loggerMiddleware } from "hono/logger";

import { logger } from "@workspace/shared/logger";
import { redact } from "@workspace/shared/utils";

/** Every request, without what its address carries: links hold tokens. */
export const requestLog = loggerMiddleware((line) => logger.info(redact(line)));
