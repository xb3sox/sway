/** Session storage: how far each page was scrolled (banner-room.ts). */
export const STORAGE_PREFIX = "yovlo:scroll:";

/**
 * Runs right after the banner's markup, before the first paint and long
 * before c15t. It shows the banner to a visitor without a c15t cookie, the
 * same thing c15t goes by, and makes room for it. It keeps a press on
 * the banner for c15t (banner.tsx); it never saves or allows anything.
 */
export const earlyBannerScript = `(() => {
  const root = document.documentElement;
  const { body, currentScript } = document;
  const banner = currentScript.previousElementSibling;
  const saved = () => /(?:^|; )c15t=([^;]*)/.exec(document.cookie)?.[1];
  if (saved() !== undefined) return;
  const isOpen = () => root.hasAttribute("data-consent-banner");
  const placeKey = () =>
    "${STORAGE_PREFIX}" + (window.navigation?.currentEntry?.key || location.href);
  document.addEventListener("DOMContentLoaded", () => {
    if (!isOpen()) return;
    // Page Down, End and Space scroll what has the focus, or else the window.
    body.tabIndex = -1;
    if (document.activeElement === body) body.focus({ preventScroll: true });
    try {
      const [visit] = performance.getEntriesByType("navigation");
      const top = Number(sessionStorage.getItem(placeKey()));
      if (!top || body.scrollTop) return;
      if (!/reload|back/.test(visit?.type)) return;
      body.scrollTo({ top, behavior: "instant" });
    } catch {}
  });
  const measure = () => root.style.setProperty(
    "--consent-banner-height",
    banner.getBoundingClientRect().height + "px",
  );
  root.setAttribute("data-consent-banner", "");
  // Its first call comes before the first paint. Asking for a height or the
  // focus here makes Chrome paint the banner alone, and the page later.
  const observer = new ResizeObserver(() =>
    isOpen() ? measure() : observer.disconnect(),
  );
  observer.observe(banner);
  // Until React answers the buttons itself. On the window, before React:
  // it stops clicks on a page it has not finished reading.
  banner.dataset.early = "";
  addEventListener("click", ({ target }) => {
    if (!("early" in banner.dataset) || !banner.contains(target)) return;
    const action = target.closest("[data-action]")?.dataset.action;
    if (!action) return;
    banner.dataset.pressed = action;
    banner.dataset.savedBefore = saved() || "";
    if (action === "customize") return;
    const top = body.scrollTop;
    body.removeAttribute("tabindex");
    root.removeAttribute("data-consent-banner");
    root.style.removeProperty("--consent-banner-height");
    window.scrollTo({ top, behavior: "instant" });
    // The browser remembers the place itself again.
    try {
      sessionStorage.removeItem(placeKey());
    } catch {}
  }, true);
  // For a page left before React is there. The browser only remembers the
  // window, and Safari has no pagehide for a page that is still loading.
  body.addEventListener("scroll", () => {
    if (!isOpen() || !("early" in banner.dataset)) return;
    try {
      sessionStorage.setItem(placeKey(), String(body.scrollTop));
    } catch {}
  }, { passive: true });
})()`;
