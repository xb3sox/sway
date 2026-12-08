import "~/lib/jitless";
import { defineBackground } from "wxt/utils/define-background";
import { storage as browserStorage } from "wxt/utils/storage";

import { Flag } from "@workspace/flags";
import {
  getBooleanFlag,
  onFlagsChange,
} from "@workspace/flags-extension/client";
import { config as i18nConfig } from "@workspace/i18n";
import { logger } from "@workspace/shared/logger";

import { appConfig } from "~/config/app";
import { isSlop } from "~/modules/sway/lib/ai";
import { withTriage } from "~/modules/sway/lib/analyze";
import { nextMoves } from "~/modules/sway/lib/learn";
import { registerLifecycle } from "~/modules/sway/lib/lifecycle";
import { syncSiteScripts } from "~/modules/sway/lib/platforms/access";
import { KEYS, storage } from "~/modules/sway/lib/storage";

import "./messaging/ai";
import "./messaging/outbox";

/** Toolbar badge = chats that need the user now (opened chats only). */
const updateBadge = async () => {
  const conversations = (await storage.getConversations()).map((c) =>
    withTriage(c),
  );
  const n = nextMoves(conversations, Infinity).filter(
    (m) => m.conversation.messages.length > 0,
  ).length;
  await chrome.action.setBadgeBackgroundColor({ color: "#8b5cf6" });
  await chrome.action.setBadgeText({ text: n ? String(n) : "" });
};

/** How often the kill switches are re-read with the panel closed. */
const FLAGS_ALARM = "sway-flags";
const FLAGS_EVERY_MINUTES = 1;

/**
 * Kill switches apply even if the panel never opens: the flags are stored,
 * and every settings read (the Tinder tab's, each tick) applies them.
 */
const checkFlags = async () => {
  const [automation, photos, known] = await Promise.all([
    getBooleanFlag(Flag.SWAY_AUTOMATION, true),
    getBooleanFlag(Flag.SWAY_PHOTO_OPENERS, true),
    storage.getKillSwitches(),
  ]);
  // A flag that failed to evaluate keeps its last value (an Off stays off).
  await storage.setKillSwitches({
    automation: automation ?? known.automation,
    photos: photos ?? known.photos,
  });
};
/** One check at a time, in order: an older read never lands after a newer one. */
let checking = Promise.resolve();
const checkFlagsLogged = () => {
  checking = checking
    .then(checkFlags)
    .catch((error: unknown) => logger.error("[sway] kill switches", error));
};

const syncSites = () =>
  void syncSiteScripts().catch((error: unknown) =>
    logger.error("[sway] site scripts", error),
  );

const main = () => {
  // Toolbar click opens the side panel — the whole product surface.
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error: unknown) => logger.error("[sway] panel behavior", error));

  updateBadge().catch((error: unknown) => logger.error("[sway] badge", error));

  // Install opens the welcome page; uninstall opens goodbye (feedback form).
  registerLifecycle({
    runtime: chrome.runtime,
    tabs: chrome.tabs,
    base: appConfig.url,
    lang: chrome.i18n.getUILanguage(),
    locales: { all: i18nConfig.locales, fallback: appConfig.locale },
  }).catch((error: unknown) => logger.error("[sway] uninstall url", error));

  // Drafts saved by older builds can break today's rules (looks, made-up
  // photos, AI words): drop them on update so they're drafted again.
  chrome.runtime.onInstalled.addListener(() => {
    storage
      .updateConversations((list) =>
        list.some((c) => c.draft && isSlop(c.draft.text))
          ? list.map((c) =>
              c.draft && isSlop(c.draft.text) ? { ...c, draft: undefined } : c,
            )
          : list,
      )
      .then(updateBadge)
      .catch((error: unknown) => logger.error("[sway] update cleanup", error));
  });

  // Optional sites the user turned on get the content script; off, removed.
  syncSites();
  chrome.permissions.onAdded.addListener(syncSites);
  chrome.permissions.onRemoved.addListener(syncSites);

  browserStorage.watch(`local:${KEYS.conversations}`, () => void updateBadge());

  checkFlagsLogged();
  onFlagsChange(checkFlagsLogged);
  void chrome.alarms.create(FLAGS_ALARM, {
    periodInMinutes: FLAGS_EVERY_MINUTES,
  });
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === FLAGS_ALARM) checkFlagsLogged();
  });
};

export default defineBackground(main);
