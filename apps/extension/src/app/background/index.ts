import "~/lib/jitless";
import { defineBackground } from "wxt/utils/define-background";
import { storage as browserStorage } from "wxt/utils/storage";

import { createFlagsClient } from "@workspace/flags-extension/client";
import { config as i18nConfig } from "@workspace/i18n";
import { logger } from "@workspace/shared/logger";

import { appConfig } from "~/config/app";
import { isSlop } from "~/modules/sway/lib/ai";
import { withTriage } from "~/modules/sway/lib/analyze";
import {
  FLAGS_PATH,
  registerKillSwitches,
} from "~/modules/sway/lib/kill-switches";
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

  // Public endpoint on the site: no cookies, no user data, no PostHog.
  const flags = createFlagsClient(
    `${appConfig.url.replace(/\/$/, "")}${FLAGS_PATH}`,
  );
  registerKillSwitches({
    refresh: flags.refresh,
    getBooleanFlag: flags.getBooleanFlag,
    alarms: chrome.alarms,
  });
};

export default defineBackground(main);
