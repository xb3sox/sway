import { defineContentScript } from "wxt/utils/define-content-script";

import { logger } from "@workspace/shared/logger";

import { detectFlags, withTriage } from "~/modules/sway/lib/analyze";
import {
  autoDraftTick,
  followOpening,
  sendTick,
} from "~/modules/sway/lib/auto-draft";
import { startAutoSwipe } from "~/modules/sway/lib/engine";
import { translatorFor } from "~/modules/sway/lib/i18n";
import {
  isTinderSettingsPage,
  readTinderPrefs,
} from "~/modules/sway/lib/prefs";
import { storage } from "~/modules/sway/lib/storage";
import {
  decorateMatchList,
  isConversationPage,
  isOwnProfilePage,
  isRecsPage,
  parseProfileText,
} from "~/modules/sway/lib/tinder";
import { syncMatchList, syncOpenThread } from "~/modules/sway/lib/tinder-sync";

/** Runs `tick` every `ms`, forever, logging (not dying on) failures. */
const every = (ms: number, name: string, tick: () => Promise<unknown>) => {
  void (async () => {
    for (;;) {
      await new Promise((r) => setTimeout(r, ms));
      await tick().catch((error: unknown) =>
        logger.warn(`[sway] ${name} failed`, error),
      );
    }
  })();
};

export default defineContentScript({
  matches: ["https://tinder.com/*", "https://*.tinder.com/*"],
  runAt: "document_idle",

  main() {
    // Sync the open thread, then send (panel Send / autopilot) on fresh state.
    every(1500, "sync", async () => {
      if (!isConversationPage(location.href)) return;
      await syncOpenThread(document, location.href);
      await sendTick(document);
    });

    every(20_000, "auto-draft", autoDraftTick);

    // Mirror tinder's match/chat list, then badge it: scam / draft ready / date.
    every(2000, "list", async () => {
      await followOpening(document);
      await syncMatchList(document);
      const [conversations, { locale }] = await Promise.all([
        storage.getConversations(),
        storage.getSettings(),
      ]);
      const t = await translatorFor(locale);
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

    // Tinder's discovery settings (age, distance, who): read only those fields.
    every(2000, "prefs import", async () => {
      if (!isTinderSettingsPage(location.href)) return;
      const read = readTinderPrefs(document);
      if (!read) return; // page still loading
      const saved = await storage.getTinderPrefs();
      if (
        saved &&
        JSON.stringify({ ...saved, at: 0 }) ===
          JSON.stringify({ ...read, at: 0 })
      )
        return;
      await storage.setTinderPrefs(read);
    });

    // Watchdog: (re)starts the swipe engine whenever auto-swipe is on, on recs.
    every(4000, "auto-swipe", async () => {
      if (
        isRecsPage(location.href) &&
        (await storage.getSettings()).actions.swipe === "auto"
      ) {
        void startAutoSwipe();
      }
    });
  },
});
