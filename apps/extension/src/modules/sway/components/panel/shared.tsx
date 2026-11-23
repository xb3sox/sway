import { storage } from "~/modules/sway/lib/storage";

/**
 * Shows a tinder page in the user's existing tinder tab (focusing it), or
 * opens one. The panel controls; the actions happen in tinder.
 */
const openTinder = async (path: string) => {
  const url = `https://tinder.com${path}`;
  // Tinder allows one active tab: reuse the one used last (a full load reclaims it).
  const [tab] = (
    await chrome.tabs.query({
      url: ["https://tinder.com/*", "https://*.tinder.com/*"],
    })
  ).sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0));

  if (tab?.id === undefined) {
    await chrome.tabs.create({ url });
    return;
  }

  await chrome.tabs.update(tab.id, { url, active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
};

export const openChat = (matchId?: string) => {
  if (matchId) void storage.setOpening({ matchId, at: Date.now() });
  void openTinder(matchId ? `/app/messages/${matchId}` : "/app/messages");
};

/** Opens the user's own tinder profile; the content script imports it. */
export const openTinderProfile = () => void openTinder("/app/profile");

/** Opens tinder's settings; the content script reads only the discovery fields. */
export const openTinderSettings = () => void openTinder("/app/settings");
