import { preload } from "react-dom";

/**
 * The two weights every first screen uses. The same files as in
 * assets/styles/arabic-font.css, so the browser fetches each one once; the
 * other two weights load from the CSS when a page needs them.
 */
const FIRST_SCREEN = [
  new URL(
    "../../../assets/fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2",
    import.meta.url,
  ),
  new URL(
    "../../../assets/fonts/ibm-plex-sans-arabic-arabic-700-normal.woff2",
    import.meta.url,
  ),
];

/** Call while rendering an Arabic page, never on another language. */
export const preloadArabicFont = () => {
  for (const { href } of FIRST_SCREEN) {
    preload(href, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  }
};
