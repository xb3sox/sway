import { createRoot } from "react-dom/client";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import { defineContentScript } from "wxt/utils/define-content-script";

import { ComposerHud } from "@/components/hud/composer-hud";
import { autoSendDraft, startAutoDraft } from "@/lib/auto-draft";
import { startAutoSwipe } from "@/lib/engine";
import { storage } from "@/lib/storage";
import { isConversationPage, isRecsPage } from "@/lib/tinder";
import { syncOpenThread } from "@/lib/tinder-sync";

import "@/assets/main.css";

declare global {
  interface Window {
    __swayContent?: string;
  }
}

export default defineContentScript({
  matches: ["https://tinder.com/*", "https://*.tinder.com/*"],
  runAt: "document_idle",
  cssInjectionMode: "ui",

  async main(ctx) {
    window.__swayContent = "running";
    console.info("[sway] content script active on", location.pathname);

    try {
      mountComposerHud(ctx);
    } catch (error) {
      window.__swayContent = "hud-crashed";
      console.error("[sway] HUD mount failed", error);
    }

    void (async () => {
      for (;;) {
        await new Promise((r) => setTimeout(r, 3000));

        if (!isConversationPage(location.href) || window.__swayContent !== "running") {
          continue;
        }

        try {
          const result = await syncOpenThread(document, location.href);

          if (result?.imported) {
            console.info(
              `[sway] synced ${result.imported} new messages with ${result.name}`,
            );
          }
        } catch (error) {
          console.warn("[sway] sync failed", error);
        }

        // Auto-send: when enabled, type + send the stored draft.
        autoSendDraft(document);
      }
    })();

    // Auto-draft loop: needs-reply threads get AI drafts automatically.
    startAutoDraft();

    void (async () => {
      for (;;) {
        await new Promise((r) => setTimeout(r, 4000));

        if (!isRecsPage(location.href)) {
          continue;
        }

        const state = await storage.getAutoSwipe();

        if (state.enabled && !document.hidden) {
          startAutoSwipe();
        }
      }
    })();
  },
});

async function mountComposerHud(
  ctx: Parameters<typeof createShadowRootUi>[0],
): Promise<void> {
  const ui = await createShadowRootUi(ctx, {
    name: "sway-composer",
    position: "overlay",
    anchor: "body",
    onMount: (container) => {
      const app = document.createElement("div");
      container.append(app);

      const root = createRoot(app);
      root.render(<ComposerHud />);
      return root;
    },
    onRemove: (root) => {
      root?.unmount();
    },
  });

  ui.mount();
}
