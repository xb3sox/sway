interface HelpContext {
  version: string;
  locale: string;
}

/**
 * The web contact page, told which build and language the panel runs.
 * Only those two: never names, chats or places.
 */
export const helpUrl = (base: string, { version, locale }: HelpContext) => {
  const url = new URL("contact", base.endsWith("/") ? base : `${base}/`);
  url.searchParams.set("source", "extension");
  url.searchParams.set("version", version);
  url.searchParams.set("locale", locale);
  return url.toString();
};
