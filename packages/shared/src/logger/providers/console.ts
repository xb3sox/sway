import { redact } from "../../utils/redact";

import type { Logger } from "../types";

/** Cleaned here, so no caller can write an address or a token by mistake. */
const write =
  (level: keyof Logger) =>
  (...args: unknown[]) => {
    console[level](...args.map((arg) => redact(arg)));
  };

export const logger: Logger = {
  info: write("info"),
  error: write("error"),
  warn: write("warn"),
  debug: write("debug"),
};
