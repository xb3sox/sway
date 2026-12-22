import { SITES } from "./sites";

import type { Site } from "./sites";
import type { PlatformId } from "./types";

/** The content script's id when registered for an optional site. */
const scriptId = (id: PlatformId) => `yovlo-site-${id}`;
/** WXT's output path for app/content. */
const CONTENT_JS = "content-scripts/content.js";

/** May YOVLO read this site's tabs? Install-time sites always can. */
export const hasSiteAccess = async (site: Site) => {
  if (!site.optional) return true;
  try {
    return await chrome.permissions.contains({ origins: site.tabUrls });
  } catch {
    return false;
  }
};

/**
 * Turns a site on: asks for exactly its hosts (and `scripting`, to run on
 * them). Call from a click: Chrome needs a user gesture.
 */
export const requestSiteAccess = async (site: Site) => {
  if (!site.optional) return true;
  try {
    const granted = await chrome.permissions.request({
      origins: site.tabUrls,
      permissions: ["scripting"],
    });
    // The background registers it too (permissions.onAdded): a duplicate id
    // from that race must not turn a granted site into "denied".
    if (granted) await registerSiteScript(site).catch(() => undefined);
    return granted;
  } catch {
    return false;
  }
};

/** Turns a site off: gives its hosts back. Its data stays on the device. */
export const removeSiteAccess = async (site: Site) => {
  if (!site.optional) return false;
  try {
    await unregisterSiteScript(site);
    return await chrome.permissions.remove({ origins: site.tabUrls });
  } catch {
    return false;
  }
};

/** The manifest's content script covers install-time sites only: add the rest. */
const registerSiteScript = async (site: Site) => {
  if (!chrome.scripting?.registerContentScripts) return;
  const id = scriptId(site.id);
  const existing = await chrome.scripting.getRegisteredContentScripts({
    ids: [id],
  });
  if (existing.length) return;
  await chrome.scripting.registerContentScripts([
    { id, matches: site.tabUrls, js: [CONTENT_JS], runAt: "document_idle" },
  ]);
};

const unregisterSiteScript = async (site: Site) => {
  if (!chrome.scripting?.unregisterContentScripts) return;
  const id = scriptId(site.id);
  const existing = await chrome.scripting.getRegisteredContentScripts({
    ids: [id],
  });
  if (existing.length) {
    await chrome.scripting.unregisterContentScripts({ ids: [id] });
  }
};

/** Background: keep content scripts in step with granted optional sites. */
export const syncSiteScripts = async () => {
  for (const site of Object.values(SITES)) {
    if (!site.optional) continue;
    if (await hasSiteAccess(site)) await registerSiteScript(site);
    else await unregisterSiteScript(site);
  }
};
