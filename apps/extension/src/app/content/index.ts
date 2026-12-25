import "~/lib/jitless";
import { defineContentScript } from "wxt/utils/define-content-script";

import { logger } from "@workspace/shared/logger";

import { Message, onMessage } from "~/lib/messaging";
import {
  AUTO_HOLD_MS,
  autoDraftTick,
  followOpening,
  nextAutoChat,
  sendTick,
} from "~/modules/yovlo/lib/auto-draft";
import {
  CANARY_EVERY_MS,
  NO_CANARY,
  canaryRound,
} from "~/modules/yovlo/lib/canary";
import { mayReadPage } from "~/modules/yovlo/lib/disclosure";
import { startAutoSwipe } from "~/modules/yovlo/lib/engine";
import { removeGlow, setGlow } from "~/modules/yovlo/lib/glow";
import {
  findHubButton,
  hubNameOf,
  isExplorePage,
  isHubPage,
} from "~/modules/yovlo/lib/hubs";
import {
  DEFAULT_PLATFORM,
  PLATFORMS,
  activePlatform,
  requiredSiteHosts,
  waitFor,
} from "~/modules/yovlo/lib/platforms";
import {
  isTinderSettingsPage,
  readTinderPrefs,
} from "~/modules/yovlo/lib/prefs";
import { hasAuto, storage } from "~/modules/yovlo/lib/storage";
import { cardTraits } from "~/modules/yovlo/lib/taste";
import { syncMatchList, syncOpenThread } from "~/modules/yovlo/lib/tinder-sync";

import type { Platform } from "~/modules/yovlo/lib/platforms";
import type { Signal } from "~/modules/yovlo/lib/taste";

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

/** This tab's site; set from the page URL when the script starts. */
let platform: Platform = PLATFORMS[DEFAULT_PLATFORM];

const cardText = () => platform.stackText(document);

/** Pages the panel may open in place: Tinder's own /app/… routes only. */
const SAFE_PATH = /^\/app\/[\w/-]{1,80}$/;

/**
 * False once the extension was reloaded or updated: this old copy of the
 * script is orphaned and every extension API throws "context invalidated".
 */
const alive = () => Boolean(chrome.runtime?.id);

/** Autopilot opens chats only after the user left Tinder alone this long. */
const IDLE_BEFORE_ROUND = 90_000;

/**
 * Shows a Tinder /app/… page like a tap on its own link (no reload). Chats
 * listed under the sidebar's Messages tab switch it first.
 */
const goTo = async (path: string) => {
  if (location.pathname === path) return true;
  const linkTo = () =>
    document.querySelector<HTMLAnchorElement>(`a[href="${CSS.escape(path)}"]`);
  if (!linkTo() && platform.isConversationPage(`${platform.origin}${path}`)) {
    // Sidebar on Matches: its 2nd tab (Messages, any language) lists chats.
    const tabs = [...document.querySelectorAll<HTMLElement>('[role="tab"]')];
    tabs[1]?.click();
    await waitFor(() => Boolean(linkTo()), 1500);
  }
  const link = linkTo();
  if (!link) return false;
  link.click();
  return waitFor(() => location.pathname === path, 2000);
};

/** Data disclosure accepted, as of the last tick (sync reads like swipe learning use it). */
let pageReadable = false;

/** Runs `tick` every `ms` while the extension lives, logging (not dying on) failures. */
const every = (ms: number, name: string, tick: () => Promise<unknown>) => {
  void (async () => {
    while (alive()) {
      await new Promise((r) => setTimeout(r, ms));
      if (!alive()) return; // reloaded: the new copy takes over, quietly
      // Nothing is read from the page until the data disclosure is accepted.
      pageReadable = await mayReadPage().catch(() => false);
      if (!pageReadable) continue;
      await tick().catch((error: unknown) => {
        if (alive()) logger.warn(`[yovlo] ${name} failed`, error);
      });
    }
  })();
};

export default defineContentScript({
  // Install-time sites; optional ones are registered when turned on.
  matches: requiredSiteHosts(),
  runAt: "document_idle",

  main() {
    platform = activePlatform(location.href);
    // The edge glow: on while YOVLO acts by itself, off when paused.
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
        ("settings" in changes ||
          "automation" in changes ||
          "killSwitches" in changes ||
          "autoRegion" in changes ||
          "checkedFor" in changes ||
          "tinderChanged" in changes)
      )
        syncGlow();
    };
    chrome.storage.onChanged.addListener(onStorage);
    syncGlow();
    // A region answer also runs out with no storage change.
    every(60_000, "glow", () => Promise.resolve(syncGlow()));

    // Panel → "show this page": switch like a click in Tinder, no reload.
    // A chat opened this way sends a queued panel message at once.
    onMessage(Message.OPEN_PATH, async ({ data: path, sender }) => {
      if (sender.id !== chrome.runtime.id || !SAFE_PATH.test(path))
        return false;
      if (!(await goTo(path))) return false;
      if (platform.isConversationPage(location.href)) {
        void (async () => {
          // Composer up = thread rendered: sync it, then send without waiting a tick.
          await waitFor(() => platform.composerValue(document) !== null, 3000);
          await syncOpenThread(document, location.href);
          await sendTick(document);
        })().catch((error: unknown) =>
          logger.warn("[yovlo] open send failed", error),
        );
      }
      return true;
    });

    // First Impressions: the panel reads the card and fills Tinder's box.
    onMessage(Message.CARD_INFO, ({ sender }) => {
      if (sender.id !== chrome.runtime.id || !platform.isSwipePage(document))
        return null;
      const text =
        platform.stackText(document) || platform.recsProfileText(document);
      return text
        ? { ...platform.cardIdentity(text), text: text.slice(0, 4000) }
        : null;
    });
    onMessage(
      Message.FILL_IMPRESSION,
      ({ data: text, sender }) =>
        sender.id === chrome.runtime.id &&
        typeof text === "string" &&
        text.length <= 500 &&
        platform.fillImpression(document, text),
    );

    // Autopilot's chat round: when the user has left Tinder alone a while,
    // open one chat that has a ready, safe draft, let it send, come back.
    let lastInput = Date.now();
    for (const type of ["pointerdown", "keydown", "wheel"] as const)
      window.addEventListener(
        type,
        (e) => {
          if (e.isTrusted) lastInput = Date.now();
        },
        true,
      );
    every(45_000, "chat round", async () => {
      if (document.hidden || Date.now() - lastInput < IDLE_BEFORE_ROUND) return;
      const [settings, automation, conversations, log] = await Promise.all([
        storage.getSettings(),
        storage.getAutomation(),
        storage.getConversations(),
        storage.getSendLog(),
      ]);
      if (automation.paused || platform.composerValue(document)) return;
      const next = nextAutoChat(
        conversations,
        settings,
        log.activity,
        Date.now(),
        log.outbox,
        log.sends,
      );
      if (!next) return;
      const back = location.pathname;
      const path = `/app/messages/${next.matchId}`;
      if (back === path || !(await goTo(path))) return;
      await waitFor(() => platform.composerValue(document) !== null, 3000);
      await syncOpenThread(document, location.href);
      await sendTick(document);
      // The first tick opens the panel's cancel window; send once it's over.
      if ((await storage.getAutoHold())?.matchId === next.matchId) {
        await new Promise((r) => setTimeout(r, AUTO_HOLD_MS + 500));
        await sendTick(document);
      }
      await new Promise((r) => setTimeout(r, 2500));
      // Back where the user left it (the swipe stack resumes there).
      if (
        location.pathname === path &&
        Date.now() - lastInput >= IDLE_BEFORE_ROUND
      )
        history.back();
    });

    // Sync the open thread, then send (panel Send / autopilot) on fresh state.
    every(1500, "sync", async () => {
      if (!platform.isConversationPage(location.href)) return;
      await syncOpenThread(document, location.href);
      await sendTick(document);
    });

    every(20_000, "auto-draft", autoDraftTick);

    // DOM canary: Tinder's markup changed → auto pauses until it reads again.
    let canary = NO_CANARY;
    every(CANARY_EVERY_MS, "canary", async () => {
      if (platform.id !== "tinder") return;
      canary = await canaryRound(document, canary);
    });

    // Mirror tinder's match/chat list. Tinder's own UI stays untouched:
    // everything YOVLO knows shows in the side panel, never on the page.
    for (const el of document.querySelectorAll("[data-yovlo-badge]"))
      el.remove();
    every(2000, "list", async () => {
      await followOpening(document);
      await syncMatchList(document);
    });

    // Logged out: the panel says "Log in to Tinder" instead of acting.
    every(2000, "login check", async () => {
      const loggedOut = platform.loggedOutState(document);
      if (loggedOut === null) return; // neutral page: leave the flag alone
      if ((await storage.getTinderLoggedOut()) !== loggedOut)
        await storage.setTinderLoggedOut(loggedOut);
    });

    // Onboarding import: the user's own profile page → goal + preferences (read-only).
    every(2000, "profile import", async () => {
      if (!platform.isOwnProfilePage(location.href)) return;
      const parsed = platform.parseProfileText(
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

    // The user's own swipes teach YOVLO their taste. YOVLO's swipes are
    // synthetic (untrusted) events, so they never count.
    let opened = { text: "", at: 0 };
    every(800, "card watch", async () => {
      if (platform.isCardOpen(document))
        opened = { text: cardText(), at: Date.now() };
    });
    const learn = (signal: Signal) => {
      if (!pageReadable || !platform.isRecsPage(location.href)) return;
      // An opened card shows its lifestyle and interests; a closed one rarely
      // does, so use the card they opened a moment ago when there is one.
      const text =
        !platform.isCardOpen(document) && Date.now() - opened.at < 60_000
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
      if (!request) return;
      if (Date.now() - request.at > 60_000) {
        // Never opened: the hub isn't spent for today, retry it later.
        await storage.setHubRequest(null);
        const { hubsDone = {} } = await storage.getAutoSwipe();
        const day = new Date(request.at).toISOString().slice(0, 10);
        if (hubsDone[request.hub] === day) {
          const { [request.hub]: _missed, ...rest } = hubsDone;
          await storage.setAutoSwipe({ hubsDone: rest });
        }
        return;
      }
      const button = findHubButton(document, request.hub);
      if (!button) return; // grid still loading
      await storage.setHubRequest(null);
      if (button instanceof HTMLElement) button.click();
    });

    // Watchdog: (re)starts the swipe engine whenever auto-swipe is on, on recs.
    every(4000, "auto-swipe", async () => {
      if (
        platform.isSwipePage(document) &&
        (await storage.getSettings()).actions.swipe === "auto"
      ) {
        void startAutoSwipe(platform);
      }
    });
  },
});
