import { defineBackground } from "wxt/utils/define-background";
import { storage as browserStorage } from "wxt/utils/storage";

import { logger } from "@workspace/shared/logger";

import { isSlop } from "~/modules/sway/lib/ai";
import { withTriage } from "~/modules/sway/lib/analyze";
import { nextMoves } from "~/modules/sway/lib/learn";
import { KEYS, storage } from "~/modules/sway/lib/storage";

import "./messaging/ai";
import "./messaging/hello";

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

const main = () => {
  // Toolbar click opens the side panel — the whole product surface.
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error: unknown) => logger.error("[sway] panel behavior", error));

  void updateBadge();

  // Drafts saved by older builds can break today's rules (looks, made-up
  // photos, AI words): drop them on update so they're drafted again.
  chrome.runtime.onInstalled.addListener(
    () =>
      void storage.updateConversations((list) =>
        list.some((c) => c.draft && isSlop(c.draft.text))
          ? list.map((c) =>
              c.draft && isSlop(c.draft.text) ? { ...c, draft: undefined } : c,
            )
          : list,
      ),
  );

  browserStorage.watch(`local:${KEYS.conversations}`, () => void updateBadge());
};

export default defineBackground(main);
