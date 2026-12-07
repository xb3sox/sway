import * as z from "zod";

import { config } from "@workspace/i18n";

const extensionContext = z.object({
  source: z.literal("extension"),
  version: z.string().regex(/^\d{1,4}(\.\d{1,4}){1,3}$/),
  locale: z.string().refine((l) => config.locales.includes(l)),
});

/**
 * Opened from the extension's Help: the message starts with its version and
 * language. Anything else in the query is ignored.
 */
export const contactPrefill = (search: string) => {
  const parsed = extensionContext.safeParse(
    Object.fromEntries(new URLSearchParams(search)),
  );
  return parsed.success
    ? `YOVLO extension ${parsed.data.version} · ${parsed.data.locale}\n\n`
    : "";
};
