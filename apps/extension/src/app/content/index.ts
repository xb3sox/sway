import { defineContentScript } from "wxt/utils/define-content-script";

import { Message, onMessage } from "~/lib/messaging";
import { extractTinderPage } from "~/modules/sway/platforms/tinder";

/**
 * Tinder adapter host. The script itself does nothing on load — no DOM
 * changes, no network activity, no data collection. It answers exactly one
 * message: an explicit, user-triggered request from the SWAY side panel to
 * read the visible page context (assisted access, plan §06).
 */
export default defineContentScript({
  matches: ["https://tinder.com/*", "https://*.tinder.com/*"],
  runAt: "document_idle",

  main() {
    onMessage(Message.EXTRACT_PAGE, () => {
      try {
        return extractTinderPage(document, location.href);
      } catch (error) {
        // Never throw across the messaging boundary — report a clean error
        // so the UI can offer the manual paste flow.
        return {
          error:
            error instanceof Error
              ? error.message
              : "Extraction failed on this page.",
        };
      }
    });
  },
});
