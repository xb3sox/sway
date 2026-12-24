import "~/lib/jitless";
import { defineBackground } from "wxt/utils/define-background";
import { storage as browserStorage } from "wxt/utils/storage";

import { createFlagsClient } from "@workspace/flags-extension/client";
import { config as i18nConfig } from "@workspace/i18n";
import { logger } from "@workspace/shared/logger";

import { appConfig } from "~/config/app";
import { isSlop } from "~/modules/yovlo/lib/ai";
import { registerBadge } from "~/modules/yovlo/lib/badge";
import {
  FLAGS_PATH,
  registerKillSwitches,
} from "~/modules/yovlo/lib/kill-switches";
import { registerLifecycle } from "~/modules/yovlo/lib/lifecycle";
import { syncSiteScripts } from "~/modules/yovlo/lib/platforms/access";
import { KEYS, storage } from "~/modules/yovlo/lib/storage";

import "./messaging/ai";
import "./messaging/outbox";
import "./messaging/settings";

import type { Conversation } from "~/modules/yovlo/lib/storage";

/** Saved by an older build, but it (or an option) breaks today's rules. */
const hasBadDraft = ({ draft }: Conversation) =>
  Boolean(draft && [draft.text, ...(draft.options ?? [])].some(isSlop));

const syncSites = () =>
  void syncSiteScripts().catch((error: unknown) =>
    logger.error("[yovlo] site scripts", error),
  );

/** A trusted settings read: puts back actions / AI picks a tab overwrote. */
const guardSettings = () =>
  void storage
    .getSavedSettings()
    .catch((error: unknown) => logger.error("[yovlo] settings guard", error));

const main = () => {
  // Toolbar click opens the side panel — the whole product surface.
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error: unknown) => logger.error("[yovlo] panel behavior", error));

  registerBadge();

  // Install opens the welcome page; uninstall opens goodbye (feedback form).
  registerLifecycle({
    runtime: chrome.runtime,
    tabs: chrome.tabs,
    base: appConfig.url,
    lang: chrome.i18n.getUILanguage(),
    locales: { all: i18nConfig.locales, fallback: appConfig.locale },
  }).catch((error: unknown) => logger.error("[yovlo] uninstall url", error));

  // Drafts saved by older builds can break today's rules (looks, made-up
  // photos, AI words, copied placeholders): drop them on update so they're drafted again.
  chrome.runtime.onInstalled.addListener(() => {
    storage
      .updateConversations((list) =>
        list.some(hasBadDraft)
          ? list.map((c) => (hasBadDraft(c) ? { ...c, draft: undefined } : c))
          : list,
      )
      .catch((error: unknown) => logger.error("[yovlo] update cleanup", error));
  });

  // Optional sites the user turned on get the content script; off, removed.
  syncSites();
  chrome.permissions.onAdded.addListener(syncSites);
  chrome.permissions.onRemoved.addListener(syncSites);

  // A Tinder tab that wrote actions or AI picks straight to chrome.storage
  // gets them put back (a trusted read restores the panel's).
  // Reading once at start also keeps the panel's copy before a tab can write.
  guardSettings();
  browserStorage.watch(`local:${KEYS.settings}`, guardSettings);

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
