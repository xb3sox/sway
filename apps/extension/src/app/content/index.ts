import "~/lib/jitless";
import { defineContentScript } from "wxt/utils/define-content-script";

import { logger } from "@workspace/shared/logger";

import { Message, onMessage } from "~/lib/messaging";
import {
  autoDraftTick,
  followOpening,
  sendTick,
} from "~/modules/sway/lib/auto-draft";
import { startAutoSwipe } from "~/modules/sway/lib/engine";
import { removeGlow, setGlow } from "~/modules/sway/lib/glow";
import {
  findHubButton,
  hubNameOf,
  isExplorePage,
  isHubPage,
} from "~/modules/sway/lib/hubs";
import {
  isTinderSettingsPage,
  readTinderPrefs,
} from "~/modules/sway/lib/prefs";
import { hasAuto, storage } from "~/modules/sway/lib/storage";
import { cardTraits } from "~/modules/sway/lib/taste";
import {
  composerValue,
  isConversationPage,
  isCardOpen,
  isOwnProfilePage,
  isRecsPage,
  isSwipePage,
  parseProfileText,
  stackText,
  waitFor,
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

/** Pages the panel may open in place: Tinder's own /app/… routes only. */
const SAFE_PATH = /^\/app\/[\w/-]{1,80}$/;

/**
 * False once the extension was reloaded or updated: this old copy of the
 * script is orphaned and every extension API throws "context invalidated".
 */
const alive = () => Boolean(chrome.runtime?.id);

/** Runs `tick` every `ms` while the extension lives, logging (not dying on) failures. */
const every = (ms: number, name: string, tick: () => Promise<unknown>) => {
  void (async () => {
    while (alive()) {
      await new Promise((r) => setTimeout(r, ms));
      if (!alive()) return; // reloaded: the new copy takes over, quietly
      await tick().catch((error: unknown) => {
        if (alive()) logger.warn(`[sway] ${name} failed`, error);
      });
    }
  })();
};

export default defineContentScript({
  matches: ["https://tinder.com/*", "https://*.tinder.com/*"],
  runAt: "document_idle",

  main() {
    // The edge glow: on while SWAY acts by itself, off when paused.
    // Follows storage changes (no polling); gone once the extension reloads.
    const syncGlow = () => {
      if (!alive()) {
        chrome.storage.onChanged.removeListener(onStorage);
        removeGlow();
        return;
      }
      void Promise.all([storage.getSettings(), storage.getAutomation()])
        .then(([settings, { paused }]) =>
          setGlow(!paused && hasAuto(settings.actions)),
        )
        .catch(() => undefined);
    };
    const onStorage = (changes: Record<string, unknown>, area: string) => {
      if (
        area === "local" &&
        ("settings" in changes || "automation" in changes)
      )
        syncGlow();
    };
    chrome.storage.onChanged.addListener(onStorage);
    syncGlow();

    // Panel → "show this page": switch like a click in Tinder, no reload.
    // A chat opened this way sends a queued panel message at once.
    onMessage(Message.OPEN_PATH, async ({ data: path, sender }) => {
      if (sender.id !== chrome.runtime.id || !SAFE_PATH.test(path))
        return false;
      if (location.pathname !== path) {
        const linkTo = () =>
          document.querySelector<HTMLAnchorElement>(
            `a[href="${CSS.escape(path)}"]`,
          );
        if (!linkTo() && isConversationPage(`https://tinder.com${path}`)) {
          // Sidebar on Matches: its 2nd tab (Messages, any language) lists chats.
          const tabs = [
            ...document.querySelectorAll<HTMLElement>('[role="tab"]'),
          ];
          tabs[1]?.click();
          await waitFor(() => Boolean(linkTo()), 1500);
        }
        const link = linkTo();
        if (!link) return false;
        link.click();
        if (!(await waitFor(() => location.pathname === path, 2000)))
          return false;
      }
      if (isConversationPage(location.href)) {
        void (async () => {
          // Composer up = thread rendered: sync it, then send without waiting a tick.
          await waitFor(() => composerValue(document) !== null, 3000);
          await syncOpenThread(document, location.href);
          await sendTick(document);
        })().catch((error: unknown) =>
          logger.warn("[sway] open send failed", error),
        );
      }
      return true;
    });

    // Sync the open thread, then send (panel Send / autopilot) on fresh state.
    every(1500, "sync", async () => {
      if (!isConversationPage(location.href)) return;
      await syncOpenThread(document, location.href);
      await sendTick(document);
    });

    every(20_000, "auto-draft", autoDraftTick);

    // Mirror tinder's match/chat list. Tinder's own UI stays untouched:
    // everything SWAY knows shows in the side panel, never on the page.
    for (const el of document.querySelectorAll("[data-sway-badge]"))
      el.remove();
    every(2000, "list", async () => {
      await followOpening(document);
      await syncMatchList(document);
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
        isSwipePage(document) &&
        (await storage.getSettings()).actions.swipe === "auto"
      ) {
        void startAutoSwipe();
      }
    });
  },
});
