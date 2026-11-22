import { createRoot } from "react-dom/client";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import { defineContentScript } from "wxt/utils/define-content-script";

import { ComposerHud } from "@/components/hud/composer-hud";
import { autoDraftTick, autoSendTick } from "@/lib/auto-draft";
import { startAutoSwipe } from "@/lib/engine";
import { storage } from "@/lib/storage";
import { detectFlags, withTriage } from "@/lib/analyze";
import { translatorFor } from "@/lib/i18n";
import {
  decorateMatchList,
  isConversationPage,
  isOwnProfilePage,
  isRecsPage,
  parseProfileText,
} from "@/lib/tinder";
import { syncOpenThread } from "@/lib/tinder-sync";

import "@/assets/main.css";

/** Runs `tick` every `ms`, forever, logging (not dying on) failures. */
const every = (ms: number, name: string, tick: () => Promise<unknown>) => {
  void (async () => {
    for (;;) {
      await new Promise((r) => setTimeout(r, ms));
      await tick().catch((error) =>
        console.warn(`[sway] ${name} failed`, error),
      );
    }
  })();
};

export default defineContentScript({
  matches: ["https://tinder.com/*", "https://*.tinder.com/*"],
  runAt: "document_idle",
  cssInjectionMode: "ui",

  async main(ctx) {
    const ui = await createShadowRootUi(ctx, {
      name: "sway-composer",
      position: "overlay",
      anchor: "body",
      onMount: (container) => {
        const root = createRoot(
          container.appendChild(document.createElement("div")),
        );
        root.render(<ComposerHud />);
        return root;
      },
      onRemove: (root) => root?.unmount(),
    });
    ui.mount();

    // Sync the open thread, then let auto-send act on the fresh state.
    every(3000, "sync", async () => {
      if (!isConversationPage(location.href)) return;
      await syncOpenThread(document, location.href);
      await autoSendTick(document);
    });

    every(20_000, "auto-draft", autoDraftTick);

    // Badges in tinder's own chat list: scam / draft ready / date.
    every(2000, "list badges", async () => {
      const [conversations, { locale }] = await Promise.all([
        storage.getConversations(),
        storage.getSettings(),
      ]);
      const t = translatorFor(locale);
      const byId = new Map(
        conversations.map((c) => [c.matchId, withTriage(c)]),
      );

      decorateMatchList(document, (id, preview) => {
        const c = byId.get(id);
        // Not synced yet: scan tinder's preview line, warn before you open it.
        if (!c)
          return detectFlags(preview).length
            ? { text: `🛡 ${t("inbox.scam")}`, tone: "danger" }
            : null;
        if (c.flags?.length)
          return { text: `🛡 ${t("inbox.scam")}`, tone: "danger" };
        if (c.date?.stage === "confirmed")
          return { text: `📅 ${t("inbox.dateConfirmed")}`, tone: "success" };
        if (c.draft)
          return { text: `✨ ${t("inbox.draftReady")}`, tone: "primary" };
        return null;
      });
    });

    // Onboarding import: the user's own profile page → goal + preferences (read-only).
    every(2000, "profile import", async () => {
      if (!isOwnProfilePage(location.href)) return;
      const parsed = parseProfileText(
        document.querySelector("main")?.innerText ?? "",
      );
      const saved = await storage.getProfile();
      if (!parsed.lookingFor && !parsed.interests.length) return; // page still loading
      if (
        saved &&
        JSON.stringify({ ...saved, importedAt: 0 }) ===
          JSON.stringify({ ...parsed, importedAt: 0 })
      )
        return;
      await storage.setProfile({ ...parsed, importedAt: Date.now() });
    });

    // Watchdog: (re)starts the swipe engine whenever it's enabled on recs.
    every(4000, "auto-swipe", async () => {
      if (isRecsPage(location.href) && (await storage.getAutoSwipe()).enabled) {
        void startAutoSwipe();
      }
    });
  },
});
