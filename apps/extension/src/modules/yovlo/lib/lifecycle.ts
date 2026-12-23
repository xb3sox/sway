/** Site pages opened when YOVLO is installed and removed. */
export const LifecyclePage = {
  WELCOME: "/welcome",
  GOODBYE: "/goodbye",
} as const;

type LifecyclePage = (typeof LifecyclePage)[keyof typeof LifecyclePage];

/**
 * A development build's site is localhost, where another project (or nothing)
 * may be running: it opens no site pages by itself.
 */
export const isLocalSite = (url: string) =>
  ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);

/**
 * After the first run, does Tinder need its swipe page? Yes with no Tinder tab
 * (`url` undefined), a Tinder help page, or when the profile import left it on
 * the user's profile.
 */
export const needsSwipePage = (url: string | undefined) => {
  if (!url) return true;
  const { hostname, pathname } = new URL(url);
  return (
    !/^(www\.)?tinder\.com$/.test(hostname) ||
    /^\/app\/(profile|settings)/.test(pathname)
  );
};

interface LifecycleDeps {
  runtime: {
    onInstalled: {
      addListener: (listener: (details: { reason: string }) => void) => void;
    };
    setUninstallURL: (url: string) => Promise<void>;
  };
  tabs: { create: (props: { url: string }) => Promise<unknown> };
  /** Site origin, e.g. `appConfig.url`. */
  base: string;
  /** Browser UI language, e.g. `chrome.i18n.getUILanguage()`. */
  lang: string;
  locales: SiteLocales;
}

/** The site's locales; the default one has no path prefix. */
export interface SiteLocales {
  all: readonly string[];
  fallback: string;
}

/** Site path in the browser's language when the site has it (`/ar/welcome`). */
export const lifecyclePath = (
  page: LifecyclePage,
  lang: string,
  locales: SiteLocales,
) => {
  const locale = lang.toLowerCase().split("-")[0] ?? "";
  const isPrefixed =
    locales.all.includes(locale) && locale !== locales.fallback;
  return isPrefixed ? `/${locale}${page}` : page;
};

/**
 * Fresh installs (not updates) open the welcome page; uninstalling opens the
 * goodbye page with a feedback form and a delete-account link.
 */
export const registerLifecycle = ({
  runtime,
  tabs,
  base,
  lang,
  locales,
}: LifecycleDeps) => {
  const url = (page: LifecyclePage) =>
    `${base}${lifecyclePath(page, lang, locales)}`;

  // Browsers keep the last uninstall page: clear one an older build set.
  if (isLocalSite(base)) return runtime.setUninstallURL("");

  runtime.onInstalled.addListener(({ reason }) => {
    if (reason !== "install") return;
    void tabs.create({ url: url(LifecyclePage.WELCOME) });
  });

  return runtime.setUninstallURL(url(LifecyclePage.GOODBYE));
};
