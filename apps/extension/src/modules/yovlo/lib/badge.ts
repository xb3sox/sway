import { storage as browserStorage } from "wxt/utils/storage";

import { logger } from "@workspace/shared/logger";
import { themes, toHex } from "@workspace/ui";

import { withTriage } from "./analyze";
import { BUSY_MS, movesOf } from "./sends";
import { KEYS, storage } from "./storage";

const BADGE_ALARM = "yovlo-badge";

/** Toolbar badge = chats that need the user now (opened chats only). */
export const updateBadge = async () => {
  const [conversations, log] = await Promise.all([
    storage.getConversations(),
    storage.getSendLog(),
  ]);
  const n = movesOf(
    conversations.map((c) => withTriage(c)),
    log,
    Infinity,
  ).filter((m) => m.conversation.messages.length > 0).length;
  // White with an ink number: it counts chats, it is not a draft (never peach).
  const { background, foreground } = themes.orange.light;
  await chrome.action.setBadgeBackgroundColor({ color: toHex(background) });
  await chrome.action.setBadgeTextColor({ color: toHex(foreground) });
  await chrome.action.setBadgeText({ text: n ? String(n) : "" });
  // A Send nobody picks up becomes a draft again by time alone.
  const { outbox } = log;
  const expires = outbox && !outbox.tried ? outbox.at + BUSY_MS : 0;
  if (expires > Date.now())
    await chrome.alarms.create(BADGE_ALARM, { when: expires });
};

const refresh = () =>
  void updateBadge().catch((error: unknown) =>
    logger.error("[yovlo] badge", error),
  );

/** Keeps the badge in step with everything its count is made of. */
export const registerBadge = () => {
  refresh();
  for (const key of [
    KEYS.conversations,
    KEYS.sends,
    KEYS.outbox,
    KEYS.activity,
    KEYS.automation,
  ])
    browserStorage.watch(`local:${key}`, refresh);
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === BADGE_ALARM) refresh();
  });
};
