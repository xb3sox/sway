import { Message, sendMessage } from "~/lib/messaging";
import { needsSwipePage } from "~/modules/yovlo/lib/lifecycle";
import { activePlatform } from "~/modules/yovlo/lib/platforms";
import { storage } from "~/modules/yovlo/lib/storage";

/** The site the panel drives (one today; picked by the user later). */
const platform = activePlatform();

/**
 * Shows a tinder page in the user's existing tinder tab (focusing it), or
 * opens one. The panel controls; the actions happen in tinder.
 */
/** Tinder allows one active tab: the one used last (a full load reclaims it). */
export const tinderTab = async () =>
  (
    await chrome.tabs.query({
      url: platform.tabUrls,
    })
  ).sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))[0];

const openTinder = async (path: string) => {
  const url = `${platform.origin}${path}`;
  const tab = await tinderTab();

  if (tab?.id === undefined) {
    await chrome.tabs.create({ url });
    return;
  }

  // Fast path: the tinder tab switches pages itself, like a click in
  // Tinder (no reload). A full load only when it can't (old or idle tab).
  const inPlace = await Promise.race([
    sendMessage(Message.OPEN_PATH, path, tab.id).catch(() => false),
    new Promise<false>((r) => setTimeout(() => r(false), 2500)),
  ]);
  await chrome.tabs.update(
    tab.id,
    inPlace ? { active: true } : { url, active: true },
  );
  await chrome.windows.update(tab.windowId, { focused: true });
};

export const openChat = (matchId?: string) => {
  if (matchId) void storage.setOpening({ matchId, at: Date.now() });
  void openTinder(
    matchId ? platform.paths.thread(matchId) : platform.paths.recs,
  );
};

/** Opens the swipe stack (where Tinder's own Boost button is). */
export const openSwipe = () => void openTinder(platform.paths.recs);

/** First run done: on to Tinder, off the profile page the import opened. */
export const openAfterFirstRun = async () => {
  const tab = await tinderTab();
  if (tab?.id === undefined || needsSwipePage(tab.url)) {
    // A profile import still reading its page: let it finish first.
    if (tab?.url && platform.isOwnProfilePage(tab.url))
      for (let i = 0; i < 12 && !(await storage.getProfile()); i++)
        await new Promise((r) => setTimeout(r, 500));
    return openTinder(platform.paths.recs);
  }
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
};

/** Opens the user's own tinder profile; the content script imports it. */
export const openTinderProfile = () => void openTinder(platform.paths.profile);

/**
 * Opens an Explore hub: straight to its page once YOVLO has seen it, else
 * via the Explore grid (the tinder tab clicks the hub by name).
 */
export const openHub = async (hub: string) => {
  const path = (await storage.getHubPaths())[hub];
  if (path) return openTinder(path);
  await storage.setHubRequest({ hub, at: Date.now() });
  await openTinder(platform.paths.explore);
};

/** Opens tinder's settings; the content script reads only the discovery fields. */
export const openTinderSettings = () =>
  void openTinder(platform.paths.settings);

/** Reverse image search (Google Lens) of a match's photo: is it someone else's? */
export const checkPhoto = (photo: string) =>
  void chrome.tabs.create({
    url: `https://lens.google.com/uploadbyurl?url=${encodeURIComponent(photo)}`,
  });
