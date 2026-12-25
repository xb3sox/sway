import { defineEnv } from "envin";
import { vercel } from "envin/presets/zod";
import * as z from "zod";

import { preset as analytics } from "@workspace/analytics-web/env";
import { preset as api } from "@workspace/api/env";
import { preset as i18n } from "@workspace/i18n/env";
import { envConfig, NodeEnv } from "@workspace/shared/constants";
import { castStringToBool } from "@workspace/shared/schema";
import { ThemeColor, ThemeMode } from "@workspace/ui";

/**
 * Store listing URL from the env. Empty (as in `.env.example`) means unset;
 * anything else must be an https URL.
 */
export const storeUrlSchema = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.url({ protocol: /^https$/ }).optional(),
);

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

const isSiteUrl = (value: string) => {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname, port, username, password, pathname, search } =
    new URL(value);
  if (username || password || pathname !== "/" || search) return false;

  const isWeb = protocol === "https:" || protocol === "http:";
  if (process.env.NODE_ENV !== NodeEnv.PRODUCTION) return isWeb;
  // Tests build for production too, but never on the real site.
  if (LOCAL_HOSTS.has(hostname)) {
    return isWeb && process.env.VERCEL_ENV !== "production";
  }
  return (
    protocol === "https:" &&
    !port &&
    /^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(hostname)
  );
};

/** Every link in our emails starts with it, so a wrong value fails the build. */
export const siteUrlSchema = z
  .string()
  .refine(isSiteUrl, "Must be the site's own https address, without a path");

/**
 * Client-side variables. The browser reads them from `src/config/public-env.ts`
 * (no zod); keep its defaults in step (`public-env.test.ts`).
 */
export const client = {
  NEXT_PUBLIC_AUTH_PASSWORD: castStringToBool.optional().default(true),
  NEXT_PUBLIC_AUTH_MAGIC_LINK: castStringToBool.optional().default(false),
  NEXT_PUBLIC_AUTH_EMAIL_OTP: castStringToBool.optional().default(false),
  NEXT_PUBLIC_AUTH_PASSKEY: castStringToBool.optional().default(true),
  NEXT_PUBLIC_GOOGLE_ONE_TAP_CLIENT_ID: z.string().optional().default(""),

  NEXT_PUBLIC_PRODUCT_NAME: z.string(),
  NEXT_PUBLIC_URL: siteUrlSchema,
  NEXT_PUBLIC_DEFAULT_LOCALE: z.string().optional().default("en"),
  NEXT_PUBLIC_THEME_MODE: z
    .enum(ThemeMode)
    .optional()
    .default(ThemeMode.SYSTEM),
  NEXT_PUBLIC_THEME_COLOR: z
    .enum(ThemeColor)
    .optional()
    .default(ThemeColor.ORANGE),

  NEXT_PUBLIC_C15T_BACKEND_URL: z.url().optional(),

  NEXT_PUBLIC_CHROME_STORE_URL: storeUrlSchema,
  NEXT_PUBLIC_EDGE_STORE_URL: storeUrlSchema,
};

export default defineEnv({
  ...envConfig,
  extends: [vercel, api, analytics, i18n],
  shared: {
    NODE_ENV: z.enum(NodeEnv).default(NodeEnv.DEVELOPMENT),
  },
  /**
   * Specify your server-side environment variables schema here.
   * This way you can ensure the app isn't built with invalid env vars.
   */
  server: {
    CONTACT_EMAIL: z.email(),
  },

  /**
   * Specify your client-side environment variables schema here.
   * For them to be exposed to the client, prefix them with `NEXT_PUBLIC_`.
   */
  clientPrefix: "NEXT_PUBLIC_",
  client,
  /**
   * Destructure all variables from `process.env` to make sure they aren't tree-shaken away.
   */
  env: {
    ...process.env,
    NEXT_PUBLIC_PRODUCT_NAME: process.env.NEXT_PUBLIC_PRODUCT_NAME,
    NEXT_PUBLIC_URL: process.env.NEXT_PUBLIC_URL,
    NEXT_PUBLIC_DEFAULT_LOCALE: process.env.NEXT_PUBLIC_DEFAULT_LOCALE,
    NEXT_PUBLIC_THEME_MODE: process.env.NEXT_PUBLIC_THEME_MODE,
    NEXT_PUBLIC_THEME_COLOR: process.env.NEXT_PUBLIC_THEME_COLOR,
    NEXT_PUBLIC_C15T_BACKEND_URL: process.env.NEXT_PUBLIC_C15T_BACKEND_URL,
    NEXT_PUBLIC_CHROME_STORE_URL: process.env.NEXT_PUBLIC_CHROME_STORE_URL,
    NEXT_PUBLIC_EDGE_STORE_URL: process.env.NEXT_PUBLIC_EDGE_STORE_URL,

    NEXT_PUBLIC_AUTH_PASSWORD: process.env.NEXT_PUBLIC_AUTH_PASSWORD,
    NEXT_PUBLIC_AUTH_MAGIC_LINK: process.env.NEXT_PUBLIC_AUTH_MAGIC_LINK,
    NEXT_PUBLIC_AUTH_EMAIL_OTP: process.env.NEXT_PUBLIC_AUTH_EMAIL_OTP,
    NEXT_PUBLIC_AUTH_PASSKEY: process.env.NEXT_PUBLIC_AUTH_PASSKEY,
    NEXT_PUBLIC_GOOGLE_ONE_TAP_CLIENT_ID:
      process.env.NEXT_PUBLIC_GOOGLE_ONE_TAP_CLIENT_ID,

    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
    NEXT_PUBLIC_SENTRY_ENVIRONMENT: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT,

    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
    NEXT_PUBLIC_POSTHOG_HOST: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    NEXT_PUBLIC_OPEN_PANEL_CLIENT_ID:
      process.env.NEXT_PUBLIC_OPEN_PANEL_CLIENT_ID,
    NEXT_PUBLIC_GOOGLE_ANALYTICS_MEASUREMENT_ID:
      process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_MEASUREMENT_ID,
    NEXT_PUBLIC_UMAMI_HOST: process.env.NEXT_PUBLIC_UMAMI_HOST,
    NEXT_PUBLIC_UMAMI_WEBSITE_ID: process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID,
    NEXT_PUBLIC_PLAUSIBLE_HOST: process.env.NEXT_PUBLIC_PLAUSIBLE_HOST,
    NEXT_PUBLIC_PLAUSIBLE_DOMAIN: process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN,
    NEXT_PUBLIC_MIXPANEL_TOKEN: process.env.NEXT_PUBLIC_MIXPANEL_TOKEN,
    NEXT_PUBLIC_VEMETRIC_PROJECT_TOKEN:
      process.env.NEXT_PUBLIC_VEMETRIC_PROJECT_TOKEN,
  },
});
