import "~/lib/jitless";

import { defineContentScript } from "wxt/utils/define-content-script";

import { logger } from "@workspace/shared/logger";

import { detectFlags, withTriage } from "~/modules/sway/lib/analyze";
import {
  autoDraftTick,
  followOpening,
  sendTick,
} from "~/modules/sway/lib/auto-draft";
import { startAutoSwipe } from "~/modules/sway/lib/engine";
import {
  findHubButton,
  hubNameOf,
  isExplorePage,
  isHubPage,
} from "~/modules/sway/lib/hubs";
import { translatorFor } from "~/modules/sway/lib/i18n";
import {
  isTinderSettingsPage,
  readTinderPrefs,
} from "~/modules/sway/lib/prefs";
import { storage } from "~/modules/sway/lib/storage";
import { cardTraits } from "~/modules/sway/lib/taste";
import {
  decorateMatchList,
  isConversationPage,
  isCardOpen,
  isOwnProfilePage,
  isRecsPage,
  parseProfileText,
  stackText,
} from "~/modules/sway/lib/tinder";
import { syncMatchList, syncOpenThread } from "~/modules/sway/lib/tinder-sync";

import type { Signal } from "~/modules/sway/lib/taste";

/** Tinder's own swipe shortcuts and buttons → what the user meant. */
const KEY_SIGNAL: Record<string, Signal> = {
  ArrowRight: "like",
  ArrowLeft: "pass",
  Enter: "superLike",
};
const BUTTON_SIGNAL: Record<string, Signal> = {
  like: "like",
  nope: "pass",
  "super like": "superLike",
};

const cardText = () => stackText(document);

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

    // The user's own swipes teach SWAY their taste. SWAY's swipes are
    // synthetic (untrusted) events, so they never count.
    let opened = { text: "", at: 0 };
    every(800, "card watch", async () => {
      if (isCardOpen(document)) opened = { text: cardText(), at: Date.now() };
    });
    const learn = (signal: Signal) => {
      if (!isRecsPage(location.href)) return;
      // An opened card shows its lifestyle and interests; a closed one rarely
      // does, so use the card they opened a moment ago when there is one.
      const text =
        !isCardOpen(document) && Date.now() - opened.at < 60_000
          ? opened.text
          : cardText();
      opened = { text: "", at: 0 };
      void storage.learnSwipe(cardTraits(text), signal);
    };
    window.addEventListener(
      "keydown",
      (e) => {
        if (!e.isTrusted || e.repeat) return;
        const signal = KEY_SIGNAL[e.key];
        if (signal) learn(signal);
      },
      true,
    );
    window.addEventListener(
      "click",
      (e) => {
        if (!e.isTrusted || !(e.target instanceof Element)) return;
        const button = e.target.closest("button");
        const label = (
          button?.innerText.trim() ||
          button?.getAttribute("aria-label") ||
          ""
        ).toLowerCase();
        const signal = BUTTON_SIGNAL[label];
        if (signal) learn(signal);
      },
      true,
    );

    // Explore hubs: open the one the panel asked for; remember each hub's path.
    every(1500, "explore", async () => {
      if (isHubPage(location.href)) {
        const name = hubNameOf(document.querySelector("main")?.innerText ?? "");
        const paths = await storage.getHubPaths();
        const path = location.pathname.replace(/\/profile$/, "");
        if (name && paths[name] !== path)
          await storage.setHubPaths({ ...paths, [name]: path });
        return;
      }
      if (!isExplorePage(location.href)) return;
      const request = await storage.getHubRequest();
      if (!request || Date.now() - request.at > 60_000) return;
      const button = findHubButton(document, request.hub);
      if (!button) return; // grid still loading
      await storage.setHubRequest(null);
      if (button instanceof HTMLElement) button.click();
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
