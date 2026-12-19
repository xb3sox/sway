import { i18nRouter } from "next-i18n-router";
import { NextRequest } from "next/server";

import { config as i18nConfig } from "@workspace/i18n";
import { getLocaleFromRequest } from "@workspace/i18n/server";

import { appConfig } from "~/config/app";
import { PATHNAME_HEADER } from "~/lib/resolve-locale";

import env from "../env.config";

export const proxy = (request: NextRequest) => {
  // Forwarded so `global-not-found` can read the locale: root params are
  // unavailable when no route matched.
  const headers = new Headers(request.headers);
  headers.set(PATHNAME_HEADER, request.nextUrl.pathname);

  return i18nRouter(new NextRequest(request, { headers }), {
    locales: i18nConfig.locales,
    defaultLocale:
      appConfig.locale || env.DEFAULT_LOCALE || i18nConfig.defaultLocale,
    localeCookie: i18nConfig.cookie,
    localeDetector: getLocaleFromRequest,
  });
};

export const config = {
  matcher: "/((?!api|static|.*\\..*|_next).*)",
  unstable_allowDynamic: ["**/node_modules/lodash*/**/*.js"],
};
