import { createRoot } from "react-dom/client";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import { defineContentScript } from "wxt/utils/define-content-script";

import { ComposerHud } from "@/components/hud/composer-hud";
import { startAutoSwipe } from "@/lib/engine";
import { storage } from "@/lib/storage";
import { isConversationPage, isRecsPage } from "@/lib/tinder";
import { syncOpenThread } from "@/lib/tinder-sync";

import "@/assets/main.css";

/**
 * On tinder.com SWAY works in the background: it syncs the open thread,
 * shows drafted replies above the composer, and runs the hidden
 * auto-swipe engine (off by default, switched in settings). The side
 * panel is info + settings only — the actions happen here.
 */
export default defineContentScript({
  matches: ["https://tinder.com/*", "https://*.tinder.com/*"],
  runAt: "document_idle",
  cssInjectionMode: "ui",

  async main(ctx) {
    mountComposerHud(ctx);

    // Sync loop: while the user sits on a conversation, keep the thread
    // current in storage — that drives drafts, triage, and the panel.
    let syncing = false;
    let lastUrl = location.href;

    void (async () => {
      for (;;) {
        await new Promise((r) => setTimeout(r, 3000));

        if (location.href === lastUrl && syncing) {
          continue;
        }

        lastUrl = location.href;

        if (!isConversationPage(location.href) || syncing) {
          continue;
        }

        syncing = true;

        try {
          const result = await syncOpenThread(document, location.href);

          if (result?.imported) {
            console.info(
              `[sway] synced ${result.imported} new messages with ${result.name}`,
            );
          }
        } catch (error) {
          console.warn("[sway] sync failed", error);
        } finally {
          syncing = false;
        }
      }
    })();

    // Auto-swipe engine: recs stack, storage-driven (hidden, off).
    const armEngine = () => {
      if (isRecsPage(location.href)) {
        void storage.getAutoSwipe().then((state) => {
          if (state.enabled) {
            startAutoSwipe();
          }
        });
      }
    };

    armEngine();

    storage.watchAutoSwipe(() => armEngine());
  },
});

function mountComposerHud(
  ctx: Parameters<typeof createShadowRootUi>[0],
): void {
  void (async () => {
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
  })();
}
