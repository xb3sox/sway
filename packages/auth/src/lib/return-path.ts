import { config } from "@workspace/i18n";

const MAX_LENGTH = 2048;
const MAX_DECODES = 5;

/** Control characters, like NUL, and half a character: no link can hold them. */
const BROKEN = /[\p{Cc}\p{Surrogate}]/u;

/** No address at all. The sign-in routes refuse it before they look anything up. */
export const isMalformedPath = (value: string) =>
  value.length > MAX_LENGTH || BROKEN.test(value);

/** Decodes until nothing changes, so nothing can hide in the encoding. */
const decodeFully = (value: string) => {
  let current = value;
  try {
    for (let count = 0; count < MAX_DECODES; count++) {
      const decoded = decodeURIComponent(current);
      if (decoded === current) return decoded;
      current = decoded;
    }
  } catch {
    /* Malformed */
  }
  return undefined;
};

/** A name: no dots, slashes, spaces or signs a server could read otherwise. */
const SEGMENT = /^[\p{L}\p{M}\p{N}_-]+$/u;

/**
 * The pages a visitor can be sent to after a link or a sign-in, with what they
 * read from the address. None of them acts on a visit. Add a page here before
 * using it as a return path; any other address gives the default page.
 */
const PAGES: Readonly<Record<string, readonly string[]>> = {
  "": [],
  pricing: [],
  "auth/join": ["invitationId", "email"],
  "auth/error": ["link", "reason", "error", "redirectTo"],
  "auth/password/update": [],
  "auth/delete-account": [],
  "auth/deleted": [],
};
const DASHBOARD = "dashboard";

const getParamsOf = (page: string) => {
  if (page === DASHBOARD || page.startsWith(`${DASHBOARD}/`)) return [];
  return Object.hasOwn(PAGES, page) ? PAGES[page] : undefined;
};

/**
 * A path on our own site that is safe to send a visitor to, or nothing. It is
 * written anew from its checked parts, not passed on. A search param given
 * twice is an array, so it is no path.
 */
export const toPagePath = (value?: unknown): string | undefined => {
  if (typeof value !== "string" || isMalformedPath(value)) return undefined;
  if (!value.startsWith("/")) return undefined;

  const [address = ""] = value.split("#", 1);
  const queryStart = address.indexOf("?");
  const path = decodeFully(
    queryStart < 0 ? address : address.slice(0, queryStart),
  );
  if (!path) return undefined;

  const segments = path === "/" ? [] : path.slice(1).split("/");
  if (!segments.every((segment) => SEGMENT.test(segment))) return undefined;

  const hasLocale = config.locales.some((locale) => locale === segments[0]);
  const allowed = getParamsOf(segments.slice(hasLocale ? 1 : 0).join("/"));
  if (!allowed) return undefined;

  const given = new URLSearchParams(
    queryStart < 0 ? "" : address.slice(queryStart),
  );
  const params = new URLSearchParams();
  for (const key of allowed) {
    const raw = given.get(key);
    const param = key === "redirectTo" ? toPagePath(raw) : raw;
    if (param) params.set(key, param);
  }

  const pathname = `/${segments.map(encodeURIComponent).join("/")}`;
  return params.size > 0 ? `${pathname}?${params.toString()}` : pathname;
};
