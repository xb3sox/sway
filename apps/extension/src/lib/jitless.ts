import { z } from "zod";

/**
 * Extension pages and the service worker forbid eval (MV3 CSP). Zod's
 * fast path probes `new Function`, which Chrome logs as a CSP error even
 * though Zod catches it. Jitless skips the probe. Imported first by every
 * entrypoint, before any schema is parsed.
 */
z.config({ jitless: true });
